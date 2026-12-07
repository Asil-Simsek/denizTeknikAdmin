/* eslint-disable no-unused-vars */
// UserManagement.jsx

import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import styles from "./UserManagement.module.scss";
import {
  FaChevronDown,
  FaChevronRight,
  FaCheckCircle,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";
import CenteredModal from "../components/ui/CenteredModal";
import Spinner from "../components/src/components/Spinner";
import { notifyUpdate, useRefetchOnUpdate } from "../utils/liveBus";
import { useTranslation } from "react-i18next";

////////////////////////////////////////////////////////////////////////////////
// Team path helpers (component dışı)
////////////////////////////////////////////////////////////////////////////////
const normPath = (s) =>
  (s || "")
    .trim()
    .replace(/\s*>\s*/g, "/") // "Ege > İzmir" → "Ege/İzmir"
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, ""); // baş/son slash temizle

const inBranch = (userTeam, branch) => {
  const u = normPath(userTeam);
  const b = normPath(branch);
  if (!b) return !u; // branch boşsa "takımsız"
  if (!u) return false;
  return u === b || u.startsWith(b + "/");
};

const getRoot = (team) => {
  const t = normPath(team);
  if (!t) return "—Takımsız—"; // Görüntülemede t('users.unassigned') kullanıyoruz
  const idx = t.indexOf("/");
  return idx === -1 ? t : t.slice(0, idx);
};

// Grup ilişkilerinden path üret
function getTeamPath(teamName, groupsMap) {
  const path = [];
  let cur = (teamName || "").trim();
  const guard = new Set();
  while (cur) {
    if (guard.has(cur)) break;
    guard.add(cur);
    path.unshift(cur);
    const parent = (groupsMap[cur] || "").trim();
    if (!parent) break;
    cur = parent;
  }
  return path;
}

// Ağaç yapısı kur
function buildTree(allTeams, groupsMap) {
  const nodes = {};
  allTeams.forEach((t) => {
    if (!t) return;
    nodes[t] = nodes[t] || { name: t, children: [] };
  });
  Object.entries(groupsMap).forEach(([child, parent]) => {
    if (!child || !parent) return;
    nodes[child] = nodes[child] || { name: child, children: [] };
    nodes[parent] = nodes[parent] || { name: parent, children: [] };
    if (!nodes[parent].children.some((n) => n.name === child)) {
      nodes[parent].children.push(nodes[child]);
    }
  });
  const childrenSet = new Set(Object.keys(groupsMap));
  const roots = Object.keys(nodes)
    .filter((n) => !childrenSet.has(n))
    .map((n) => nodes[n]);
  return roots;
}

// sessionStorage'tan grup ilişkilerini oku (component dışı, güvenli)
function readGroups() {
  try {
    return JSON.parse(sessionStorage.getItem("teamGroups") || "{}");
  } catch {
    return {};
  }
}

// 👉 Birleştirme sonrası local "customTeams" ve "teamGroups" temizleyici
function pruneCustomTeamsAfterMerge({ sources = [], target = "" }) {
  try {
    // customTeams: kaynakları sil, hedefi (varsa) ekle
    const raw = sessionStorage.getItem("customTeams");
    const list = raw ? JSON.parse(raw) : [];
    const sset = new Set(sources.map(normPath));
    const kept = list.filter((t) => !sset.has(normPath(t)));
    if (target) kept.push(normPath(target));
    const next = Array.from(new Set(kept)).sort((a, b) =>
      a.localeCompare(b, "tr")
    );
    sessionStorage.setItem("customTeams", JSON.stringify(next));
  } catch (_) {
    /* empty */
  }

  try {
    // teamGroups: kaynak düğümleri ve onlara işaret eden parent'ları temizle
    const rawG = sessionStorage.getItem("teamGroups");
    const gm = rawG ? JSON.parse(rawG) : {};
    const sset = new Set(sources.map(normPath));

    // 1) key'i kaynak olanları sil
    Object.keys(gm).forEach((child) => {
      if (sset.has(normPath(child))) delete gm[child];
    });

    // 2) parent'ı kaynak olanları hedefe bağla (hedef varsa), yoksa parent'ı kaldır
    Object.keys(gm).forEach((child) => {
      if (sset.has(normPath(gm[child]))) {
        if (target) gm[child] = normPath(target);
        else delete gm[child];
      }
    });

    sessionStorage.setItem("teamGroups", JSON.stringify(gm));
    // eslint-disable-next-line no-empty
  } catch (_) {}
}

/**
 * users[].team path'lerinden görsel bir ağaç kurar.
 * Node şeması: { name, path, users[], children[] }
 * - Yaprak node: children.length === 0 → sadece o path'teki kullanıcıları içerir
 * - "__UNASSIGNED__": takımsız kullanıcılar için özel yaprak
 */
function buildTeamTreeFromUsers(users) {
  const roots = new Map(); // name -> node(holder)
  const getOrCreate = (parentMap, name, path) => {
    if (!parentMap.has(name)) {
      parentMap.set(name, { name, path, children: new Map(), users: [] });
    }
    return parentMap.get(name);
  };

  (users || []).forEach((u) => {
    const p = normPath(u.team);
    if (!p) return; // takımsızları sonra ekleyeceğiz
    const parts = p.split("/");
    let curMap = roots;
    let acc = "";
    parts.forEach((part, idx) => {
      acc = acc ? acc + "/" + part : part;
      const node = getOrCreate(curMap, part, acc);
      if (idx === parts.length - 1) node.users.push(u);
      curMap = node.children;
    });
  });

  // Takımsızlar için tek yaprak
  const unassigned = (users || []).filter((u) => !normPath(u.team));
  if (unassigned.length) {
    const na = {
      name: "—Takımsız—", // Görüntülemede t('users.unassigned') kullanıyoruz
      path: "",
      children: new Map(),
      users: unassigned,
    };
    roots.set("__UNASSIGNED__", na);
  }

  // Map → Array (children da)
  const mapToArray = (m) =>
    Array.from(m.values()).map((n) => ({
      name: n.name,
      path: n.path,
      users: n.users,
      children: mapToArray(n.children),
    }));

  return mapToArray(roots);
}
// users ve teams'ten eksiksiz ağaç kurar, boş takımlar da görünür
function buildCompleteTeamTree(allTeams, users) {
  const roots = new Map(); // name -> node(holder)
  const byPath = new Map(); // "Türkiye/Ege" -> node

  const getOrCreate = (parentMap, name, path) => {
    if (!parentMap.has(name)) {
      parentMap.set(name, { name, path, children: new Map(), users: [] });
    }
    const node = parentMap.get(name);
    if (path != null) byPath.set(path, node);
    return node;
  };

  // 1) Tüm team path’lerini (ve ara segmentlerini) düğüm olarak yarat
  (allTeams || []).forEach((p) => {
    const n = normPath(p);
    if (!n) return;
    const parts = n.split("/");
    let cur = roots;
    let acc = "";
    parts.forEach((part) => {
      acc = acc ? acc + "/" + part : part;
      const node = getOrCreate(cur, part, acc);
      cur = node.children;
    });
  });

  // 2) Kullanıcıları kendi tam path düğümüne iliştir
  (users || []).forEach((u) => {
    const p = normPath(u.team);
    if (!p) return; // takımsızları sonra ekle
    const node = byPath.get(p);
    if (node) node.users.push(u);
    else {
      // path 'teams' içinde yoksa, yine de ağaçta oluştur
      const parts = p.split("/");
      let cur = roots;
      let acc = "";
      let last = null;
      parts.forEach((part) => {
        acc = acc ? acc + "/" + part : part;
        last = getOrCreate(cur, part, acc);
        cur = last.children;
      });
      last && last.users.push(u);
    }
  });

  // 3) Takımsızlar için özel yaprak
  const unassigned = (users || []).filter((u) => !normPath(u.team));
  const mapToArray = (m) =>
    Array.from(m.values()).map((n) => ({
      name: n.name,
      path: n.path,
      users: n.users,
      children: mapToArray(n.children),
    }));

  const arr = mapToArray(roots);
  if (unassigned.length) {
    arr.push({
      name: "—Takımsız—", // Görüntülemede t('users.unassigned') kullanıyoruz
      path: "",
      users: unassigned,
      children: [],
    });
  }
  return arr;
}

// Bir takım path'i için akordeonda açılması gereken anahtarları üret
const pathKeysOf = (teamName) => {
  const p = normPath(teamName);
  if (!p) return ["__UNASSIGNED__"];
  const parts = p.split("/");
  const keys = [];
  let acc = "";
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    keys.push(acc);
  }
  return keys;
};

////////////////////////////////////////////////////////////////////////////////

const ROOT_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";
const ALLOWED_LEADER_PERMS = ["mail", "delete", "database"];
/**
 * YAPRAK TABLO BİLEŞENİ
 * (Sadece yaprak node için kullanıcı tablosu render eder)
 */
function LeafUsersTable({
  node,
  styles,
  expandedSections,
  toggleSection,
  fullPathOf,
  isRootAdmin,
  isLeader,
  bulkSelected,
  setBulkSelected,
  handleSaveRole,
  handleSavePermissions,
  handleToggleStatus,
  handlePermissionChange,
  openResetModal,
  deleteUser,
  setBackupUser,
  setEditingUserId,
  setEditingRoleUserId,
  backupUser,
  savingPerm,
  savingRole,
  statusBusy,
  currentUser,
  users,
  setUsers,
  customRoleUserIds,
  setCustomRoleUserIds,
  teamModal,
  setTeamModal,
  // yeni filtre & arama props
  selectedFilterTeam,
  selectedFilterUserId,
  debouncedQuery,
  // EKLENDİ: düzenleme id'leri
  editingUserId,
  editingRoleUserId,
}) {
  const { t } = useTranslation();

  // Tablo için filtre: takım, kullanıcı ve arama
  const leafUsers = (node.users || [])
    .filter((u) => {
      // Takım filtresi (Tümü değilse, exact eşleşme)
      if (selectedFilterTeam && selectedFilterTeam !== "Tümü") {
        if (normPath(u.team) !== normPath(selectedFilterTeam)) return false;
      }
      return true;
    })
    .filter((u) => {
      // Kullanıcı filtresi
      if (selectedFilterUserId) return u.id === selectedFilterUserId;
      return true;
    })
    .filter((u) => {
      // 2 sn sonrası arama: hem kullanıcı adı hem takım path'i
      const q = (debouncedQuery || "").toLowerCase();
      if (!q) return true;
      const uname = (u.username || "").toLowerCase();
      const tpath = (
        fullPathOf ? fullPathOf(u.team) : u.team || ""
      ).toLowerCase();
      return uname.includes(q) || tpath.includes(q);
    });

  if (leafUsers.length === 0) {
    return (
      <div style={{ opacity: 0.6, padding: "6px 2px" }}>
        {t("users:noUsersHere")}
      </div>
    );
  }

  // İzin label'larını i18n'den çek
  const PERM_LABELS = {
    full: t("users:permTam"),
    general: t("users:permGeneral"),
    regions: t("users:permRegions"),
    content: t("users:permContent"),
    users: t("users:permUsers"),
    mail: t("users:permMail"),
    delete: t("users:permDelete"),
    database: t("users:permDatabase"),
  };

  const PERM_KEYS = [
    "full",
    "general",
    "regions",
    "content",
    "users",
    "mail",
    "delete",
    "database",
  ];
  // Lider sadece şu izinleri görsün/atsın; root tümünü
  const visiblePermKeys = isRootAdmin ? PERM_KEYS : ALLOWED_LEADER_PERMS;

  return (
    <div className={styles.tableWrapper} style={{ marginTop: "1rem" }}>
      <h2>{node.path || t("users:unassigned")}</h2>

      <table className={styles.table}>
        <thead>
          <tr>
            {/* Seçim sütunu – sadece root admin */}
            <th style={{ width: 36 }}>
              {isRootAdmin && (
                <input
                  type="checkbox"
                  aria-label="Bu yapraktaki tüm kullanıcıları seç"
                  onChange={(e) => {
                    const ids = leafUsers.map((u) => u.id);
                    setBulkSelected((prev) => {
                      const next = new Set(prev);
                      if (e.target.checked) {
                        ids.forEach((id) => next.add(id));
                      } else {
                        ids.forEach((id) => next.delete(id));
                      }
                      return next;
                    });
                  }}
                  // tam seçiliyse checked, kısmi seçiliyse indeterminate
                  ref={(el) => {
                    if (!el) return;
                    const ids = leafUsers.map((u) => u.id);
                    const selectedCount = ids.filter((id) =>
                      bulkSelected.has(id)
                    ).length;
                    el.indeterminate =
                      selectedCount > 0 && selectedCount < ids.length;
                    el.checked =
                      selectedCount > 0 && selectedCount === ids.length;
                  }}
                />
              )}
            </th>
            <th>{t("users:thUsername")}</th>
            <th>{t("users:thRole")}</th>
            <th>{t("users:thStatus")}</th>
            <th>{t("users:thTeam")}</th>
            <th>{t("users:thPerms")}</th>
            <th>{t("users:thActions")}</th>
          </tr>
        </thead>

        <tbody>
          {leafUsers.map((user) => {
            const isPermEditing = editingUserId === user.id;
            const isRoleEditing = editingRoleUserId === user.id;

            return (
              <tr key={user.id}>
                <td className={styles.tablePick}>
                  {isRootAdmin && (
                    <input
                      type="checkbox"
                      checked={bulkSelected.has(user.id)}
                      onChange={(e) => {
                        setBulkSelected((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(user.id);
                          else next.delete(user.id);
                          return next;
                        });
                      }}
                    />
                  )}
                </td>
                <td>{user.username}</td>
                <td
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {/* ROL HÜCRESİ - düzenlenebilir */}
                  {isRoleEditing ? (
                    <div className={styles.roleEditor}>
                      <select
                        className={styles.roleSelect}
                        value={
                          customRoleUserIds.includes(user.id)
                            ? t("users:roleOther")
                            : user.role
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === t("users:roleOther")) {
                            setCustomRoleUserIds((prev) => [...prev, user.id]);
                            setUsers((prev) =>
                              prev.map((u) =>
                                u.id === user.id ? { ...u, role: "" } : u
                              )
                            );
                          } else {
                            setCustomRoleUserIds((prev) =>
                              prev.filter((id) => id !== user.id)
                            );
                            setUsers((prev) =>
                              prev.map((u) =>
                                u.id === user.id ? { ...u, role: val } : u
                              )
                            );
                          }
                        }}
                      >
                        <option value={t("users:roleAdmin")}>
                          {t("users:roleAdmin")}
                        </option>
                        <option value={t("users:roleAgent")}>
                          {t("users:roleAgent")}
                        </option>
                        <option value={t("users:roleOther")}>
                          {t("users:roleOther")}
                        </option>
                      </select>

                      {customRoleUserIds.includes(user.id) && (
                        <input
                          type="text"
                          placeholder={t("users:otherRoleInput")}
                          className={styles.otherRoleInput}
                          value={user.role}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUsers((prev) =>
                              prev.map((u) =>
                                u.id === user.id ? { ...u, role: val } : u
                              )
                            );
                          }}
                        />
                      )}

                      <div className={styles.editControls}>
                        <button
                          className={styles.saveBtn}
                          onClick={() => handleSaveRole(user)}
                          disabled={!!savingRole[user.id]}
                        >
                          {savingRole[user.id] ? (
                            <>
                              <Spinner size={16} />{" "}
                              <span style={{ marginLeft: 8 }}>
                                {t("users:updating")}
                              </span>
                            </>
                          ) : (
                            t("users:update")
                          )}
                        </button>
                        <button
                          className={styles.cancelBtn}
                          onClick={() => {
                            setUsers((prev) =>
                              prev.map((u) =>
                                u.id === user.id ? backupUser : u
                              )
                            );
                            setEditingRoleUserId(null);
                          }}
                          disabled={!!savingRole[user.id]}
                        >
                          {t("users:revert")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    user.role
                  )}
                </td>

                <td>
                  {user.active
                    ? t("users:statusActive")
                    : t("users:statusPassive")}
                </td>

                <td>
                  {user.team ? (
                    <>
                      <strong>
                        {fullPathOf ? fullPathOf(user.team) : user.team}
                      </strong>
                      <br />
                      <br />
                      {user.teamLeader && (
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 10,
                            background: "#e8f5e9",
                            color: "#2e7d32",
                            fontSize: 12,
                            textAlign: "center",
                          }}
                        >
                          {t("users:leader")}
                        </span>
                      )}
                    </>
                  ) : (
                    <span style={{ opacity: 0.7 }}>-</span>
                  )}
                </td>

                <td className={styles.permissionsCell}>
                  {/* İzinler - düzenleme modunda checkbox'lar */}
                  {isPermEditing ? (
                    <div className={styles.permissionEditWrap}>
                      <div className={styles.permissionGrid}>
                        {visiblePermKeys.map((permKey) => (
                          <label
                            key={permKey}
                            className={`${styles.permissionItem} ${
                              user.permissions?.[permKey]
                                ? styles.activePerm
                                : ""
                            }`}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={!!user.permissions?.[permKey]}
                              onChange={() =>
                                handlePermissionChange(user.id, permKey)
                              }
                              disabled={
                                permKey === "users" &&
                                (user?.teamLeader
                                  ? !isRootAdmin // liderse: sadece root admin değiştirebilir
                                  : true) // lider değilse: her zaman kilitli
                              }
                              title={
                                permKey === "users"
                                  ? user?.teamLeader
                                    ? isRootAdmin
                                      ? undefined
                                      : t("users:onlyRootCanChangeUsers")
                                    : t("users:usersPermLocked")
                                  : undefined
                              }
                            />

                            <span className={styles.permissionLabel}>
                              {PERM_LABELS[permKey]}
                            </span>
                          </label>
                        ))}
                      </div>

                      <div
                        className={styles.editControls}
                        style={{ marginTop: 8 }}
                      >
                        <button
                          className={styles.saveBtn}
                          onClick={() => handleSavePermissions(user)}
                          disabled={!!savingPerm[user.id]}
                        >
                          {savingPerm[user.id] ? (
                            <>
                              <Spinner size={16} />{" "}
                              <span style={{ marginLeft: 8 }}>
                                {t("users:updating")}
                              </span>
                            </>
                          ) : (
                            t("users:update")
                          )}
                        </button>
                        <button
                          className={styles.cancelBtn}
                          onClick={() => {
                            setUsers((prev) =>
                              prev.map((u) =>
                                u.id === user.id ? backupUser : u
                              )
                            );
                            setEditingUserId(null);
                          }}
                          disabled={!!savingPerm[user.id]}
                        >
                          {t("users:revert")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        className={`${styles.permToggleBtn} ${
                          expandedSections[user.id]?.permList ? styles.open : ""
                        }`}
                        onClick={() => toggleSection(user.id, "permList")}
                        aria-expanded={!!expandedSections[user.id]?.permList}
                        aria-controls={`perm-list-${user.id}`}
                        title={
                          expandedSections[user.id]?.permList
                            ? t("users:hidePerms")
                            : t("users:showPerms")
                        }
                      >
                        <FaChevronDown className={styles.icon} />
                      </button>

                      {expandedSections[user.id]?.permList && (
                        <div
                          id={`perm-list-${user.id}`}
                          className={styles.permissionGrid}
                        >
                          {visiblePermKeys.map((permKey) => {
                            if (
                              user.permissions?.full &&
                              permKey !== "full" &&
                              false !== user.id
                            ) {
                              return null;
                            }
                            return (
                              <div
                                key={permKey}
                                className={`${styles.permissionItem}`}
                              >
                                {user.permissions?.[permKey] && (
                                  <div
                                    className={`${styles.permissionItem} ${styles.activePerm}`}
                                  >
                                    <span className={styles.permissionLabel}>
                                      <FaCheckCircle
                                        style={{
                                          marginRight: 6,
                                          fontSize: "smaller",
                                        }}
                                      />
                                      {PERM_LABELS[permKey]}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </td>

                <td className={styles.actionsCell}>
                  {/* Hesap Durumu → sadece root admin */}
                  {isRootAdmin && (
                    <div className={styles.dropdownSection}>
                      <button
                        className={`${styles.sectionHeader} ${
                          expandedSections[user.id]?.status ? styles.open : ""
                        }`}
                        onClick={() => toggleSection(user.id, "status")}
                      >
                        <span>{t("users:accountStatus")}</span>
                        <FaChevronDown className={styles.icon} />
                      </button>

                      {expandedSections[user.id]?.status && (
                        <div className={styles.dropdownContent}>
                          <button
                            className={`${styles.toggleBtn} ${
                              styles.activeOption
                            } ${
                              user.active
                                ? styles.selectedStatus
                                : styles.dimmedStatus
                            }`}
                            onClick={() => handleToggleStatus(user, true)}
                            disabled={!!statusBusy[user.id]}
                          >
                            {statusBusy[user.id] ? (
                              <Spinner size={14} />
                            ) : (
                              t("users:statusActive")
                            )}
                          </button>

                          <button
                            className={`${styles.toggleBtn} ${
                              styles.passiveOption
                            } ${
                              !user.active
                                ? styles.selectedStatus
                                : styles.dimmedStatus
                            }`}
                            onClick={() => handleToggleStatus(user, false)}
                            disabled={!!statusBusy[user.id]}
                          >
                            {statusBusy[user.id] ? (
                              <Spinner size={14} />
                            ) : (
                              t("users:statusPassive")
                            )}
                          </button>

                          <span className={styles.statusText}>
                            {t("users:accountStatusText", {
                              status: user.active
                                ? t("users:statusActive")
                                : t("users:statusPassive"),
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {/* Takım (sadece root admin) */}
                  {isRootAdmin && (
                    <div className={styles.dropdownSection}>
                      <button
                        className={`${styles.sectionHeader} ${
                          expandedSections[user.id]?.team ? styles.open : ""
                        }`}
                        onClick={() => toggleSection(user.id, "team")}
                      >
                        <span>{t("users:teamSection")}</span>
                        <FaChevronDown className={styles.icon} />
                      </button>

                      {expandedSections[user.id]?.team && (
                        <div className={styles.dropdownContent}>
                          <button
                            className={styles.permissionUpdateBtn}
                            onClick={() => {
                              if (!isRootAdmin) return;
                              setTeamModal({
                                open: true,
                                user,
                                teamName: user.team || "",
                                isLeader: !!user.teamLeader,
                                saving: false,
                                error: "",
                              });
                            }}
                          >
                            {t("users:manageTeam")}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* İzinleri Yönet */}
                  <div className={styles.dropdownSection}>
                    <button
                      className={`${styles.sectionHeader} ${
                        expandedSections[user.id]?.permissions
                          ? styles.open
                          : ""
                      }`}
                      onClick={() => toggleSection(user.id, "permissions")}
                    >
                      <span>{t("users:managePerms")}</span>
                      <FaChevronDown className={styles.icon} />
                    </button>
                    {expandedSections[user.id]?.permissions && (
                      <div className={styles.dropdownContent}>
                        <button
                          className={styles.permissionUpdateBtn}
                          onClick={() => {
                            setBackupUser(JSON.parse(JSON.stringify(user)));
                            setEditingUserId(user.id);
                          }}
                        >
                          {t("users:updatePerms")}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Rolü Yönet */}
                  <div className={styles.dropdownSection}>
                    <button
                      className={`${styles.sectionHeader} ${
                        expandedSections[user.id]?.role ? styles.open : ""
                      }`}
                      onClick={() => toggleSection(user.id, "role")}
                    >
                      <span>{t("users:manageRole")}</span>
                      <FaChevronDown className={styles.icon} />
                    </button>
                    {expandedSections[user.id]?.role && (
                      <div className={styles.dropdownContent}>
                        <button
                          className={styles.roleUpdateBtn}
                          onClick={() => {
                            setBackupUser(JSON.parse(JSON.stringify(user)));
                            setEditingRoleUserId(user.id);
                          }}
                        >
                          {t("users:updateRole")}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Güvenlik İşlemleri */}
                  <div className={styles.dropdownSection}>
                    <button
                      className={`${styles.sectionHeader} ${
                        expandedSections[user.id]?.security ? styles.open : ""
                      }`}
                      onClick={() => toggleSection(user.id, "security")}
                    >
                      <span>{t("users:securityOps")}</span>
                      <FaChevronDown className={styles.icon} />
                    </button>
                    {expandedSections[user.id]?.security && (
                      <div className={styles.dropdownContent}>
                        {(isRootAdmin ||
                          user.createdBy === currentUser?.username) && (
                          <button
                            className={styles.enabledBtn}
                            onClick={() => openResetModal(user)}
                          >
                            {t("users:resetPassword")}
                          </button>
                        )}

                        <button
                          className={styles.deleteBtn}
                          onClick={() => deleteUser(user.id)}
                        >
                          {t("users:deleteUserBtn")}
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * REKÜRSİF AKORDEON BİLEŞENİ
 * (Yaprakta tablo, iç node'da çocuk akordeonlar)
 */
function TeamAccordion({
  node,
  openNodes,
  toggleNode,
  // yeni: filtre & arama
  selectedFilterTeam,
  selectedFilterUserId,
  debouncedQuery,

  expandedSections,
  toggleSection,
  isRootAdmin,
  isLeader,
  styles,
  fullPathOf,
  bulkSelected,
  setBulkSelected,
  handleSaveRole,
  handleSavePermissions,
  handleToggleStatus,
  handlePermissionChange,
  openResetModal,
  deleteUser,
  setBackupUser,
  setEditingUserId,
  setEditingRoleUserId,
  backupUser,
  savingPerm,
  savingRole,
  statusBusy,
  currentUser,
  users,
  setUsers,
  customRoleUserIds,
  setCustomRoleUserIds,
  teamModal,
  setTeamModal,
  // EKLENDİ: düzenleme id'leri
  editingUserId,
  editingRoleUserId,
}) {
  const { t } = useTranslation();
  const key = node.path || "__UNASSIGNED__";
  const isLeaf = (node.children || []).length === 0;

  return (
    <div className={styles.moduleBox}>
      <button
        className={`${styles.sectionHeader} ${
          openNodes[key] ? styles.open : ""
        }`}
        onClick={() => toggleNode(key)}
        title={node.name}
      >
        <span>
          {node.name === "—Takımsız—" ? /* görüntü i18n */ "—" : node.name}
        </span>
        <FaChevronRight className={styles.icon} />
      </button>

      {openNodes[key] && (
        <div style={{ padding: "0.75rem 0" }}>
          {/* Bu düğümün kendi kullanıcıları */}
          {node.users && node.users.length > 0 ? (
            <LeafUsersTable
              node={node}
              styles={styles}
              expandedSections={expandedSections}
              toggleSection={toggleSection}
              fullPathOf={fullPathOf}
              isRootAdmin={isRootAdmin}
              bulkSelected={bulkSelected}
              setBulkSelected={setBulkSelected}
              isLeader={isLeader}
              handleSaveRole={handleSaveRole}
              handleSavePermissions={handleSavePermissions}
              handleToggleStatus={handleToggleStatus}
              handlePermissionChange={handlePermissionChange}
              openResetModal={openResetModal}
              deleteUser={deleteUser}
              setBackupUser={setBackupUser}
              setEditingUserId={setEditingUserId}
              setEditingRoleUserId={setEditingRoleUserId}
              backupUser={backupUser}
              savingPerm={savingPerm}
              savingRole={savingRole}
              statusBusy={statusBusy}
              currentUser={currentUser}
              users={users}
              setUsers={setUsers}
              customRoleUserIds={customRoleUserIds}
              setCustomRoleUserIds={setCustomRoleUserIds}
              teamModal={teamModal}
              setTeamModal={setTeamModal}
              selectedFilterTeam={selectedFilterTeam}
              selectedFilterUserId={selectedFilterUserId}
              debouncedQuery={debouncedQuery}
              editingUserId={editingUserId}
              editingRoleUserId={editingRoleUserId}
            />
          ) : (
            <div
              className={styles.emptyTeamNote}
              style={{ opacity: 0.7, padding: "6px 2px", fontStyle: "italic" }}
            >
              {t("users:noUsersHere")}
            </div>
          )}

          {/* Çocuk düğümler */}
          {(node.children || []).map((child) => (
            <TeamAccordion
              key={child.path || child.name}
              node={child}
              openNodes={openNodes}
              toggleNode={toggleNode}
              selectedFilterTeam={selectedFilterTeam}
              selectedFilterUserId={selectedFilterUserId}
              debouncedQuery={debouncedQuery}
              expandedSections={expandedSections}
              toggleSection={toggleSection}
              isRootAdmin={isRootAdmin}
              isLeader={isLeader}
              styles={styles}
              fullPathOf={fullPathOf}
              bulkSelected={bulkSelected}
              setBulkSelected={setBulkSelected}
              handleSaveRole={handleSaveRole}
              handleSavePermissions={handleSavePermissions}
              handleToggleStatus={handleToggleStatus}
              handlePermissionChange={handlePermissionChange}
              openResetModal={openResetModal}
              deleteUser={deleteUser}
              setBackupUser={setBackupUser}
              setEditingUserId={setEditingUserId}
              setEditingRoleUserId={setEditingRoleUserId}
              backupUser={backupUser}
              savingPerm={savingPerm}
              savingRole={savingRole}
              statusBusy={statusBusy}
              currentUser={currentUser}
              users={users}
              setUsers={setUsers}
              customRoleUserIds={customRoleUserIds}
              setCustomRoleUserIds={setCustomRoleUserIds}
              teamModal={teamModal}
              setTeamModal={setTeamModal}
              editingUserId={editingUserId}
              editingRoleUserId={editingRoleUserId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function UserManagement() {
  const { t } = useTranslation(); // <<< i18n

  // ---------------- State'ler (üstte toplu) ----------------

  const [deleteTeamName, setDeleteTeamName] = useState("");

  const [openCreateTeam, setOpenCreateTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [teams, setTeams] = useState([]);
  const [teamRoots, setTeamRoots] = useState([]); // gelecekte ağaç görünümü için
  const [openTeam, setOpenTeam] = useState(null);
  const [users, setUsers] = useState([]);
  // Takım başına kullanıcı sayısı (exact eşleşme)
  const teamUserCounts = useMemo(() => {
    const map = Object.fromEntries((teams || []).map((t) => [t, 0]));
    (users || []).forEach((u) => {
      const p = normPath(u.team);
      if (p) map[p] = (map[p] || 0) + 1;
    });
    return map;
  }, [teams, users]);

  const deleteImpact = useMemo(() => {
    const dp = normPath(deleteTeamName);
    if (!dp) return { exact: 0, desc: 0 };
    let exact = 0,
      desc = 0;
    (users || []).forEach((u) => {
      const tpath = normPath(u.team);
      if (!tpath) return;
      if (tpath === dp) exact++;
      else if (tpath.startsWith(dp + "/")) desc++;
    });
    return { exact, desc };
  }, [deleteTeamName, users]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [groupsMap, setGroupsMap] = useState({}); // üst-alt takım ilişkileri

  const [customRoleUserIds, setCustomRoleUserIds] = useState([]);
  const [customRole, setCustomRole] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Arama & filtreler
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState(""); // 2sn sonra ayarlanır
  const [filterTeam, setFilterTeam] = useState("Tümü"); // not: iç mantıkta "Tümü" kontrolü var
  const [filterUserId, setFilterUserId] = useState(""); // sadece seçili takımdaki kullanıcılar

  const [expandedSections, setExpandedSections] = useState({});
  const [editingUserId, setEditingUserId] = useState(null);
  const [editingRoleUserId, setEditingRoleUserId] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const PWD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;
  // NEW: Toplu durum modal state
  const [bulkStatusModal, setBulkStatusModal] = useState({ open: false });
  // NEW: Seçili kullanıcı listesi (önizleme için)
  const [bulkSelected, setBulkSelected] = useState(new Set());
  const bulkSelectedUsers = useMemo(
    () => users.filter((u) => bulkSelected.has(u.id)),
    [users, bulkSelected]
  );

  const [permissions, setPermissions] = useState({
    full: false,
    general: false,
    regions: false,
    content: false,
    users: false,
    mail: false,
    delete: false,
    database: false,
  });
  const [backupUser, setBackupUser] = useState(null);

  // Tree accordion open state
  const [openNodes, setOpenNodes] = useState({});

  const toggleNode = (key) =>
    setOpenNodes((prev) => ({ ...prev, [key]: !prev[key] }));

  // Root admin kontrolü
  const isRootAdmin =
    currentUser?.role === "admin" && currentUser?.id === ROOT_UUID;
  // EKLE: Lider flag'i (rol fark etmeksizin)
  const isLeader = !!currentUser?.teamLeader;

  // EKLE: Erişim yok (root değil ve lider değil)
  const noAccess = !isRootAdmin && !isLeader;

  // ⬇️ Müşteri politikası yönetim kuralları
  const canManageTarget = React.useCallback(
    (actor, target) => {
      if (!actor || !target) return false;
      if (isRootAdmin) return true;
      if (!actor.teamLeader) return false;
      const a = normPath(actor.team || "");
      const t = normPath(target.team || "");
      if (!a || !t) return false;
      return t === a || t.startsWith(a + "/");
    },
    [isRootAdmin]
  );

  /**
   * actor, target için "mode" değerini atayabilir mi?
   * mode: "global" | "leader" | "self" | "none"
   */
  const isModeAllowedByActor = React.useCallback(
    (actor, target, mode) => {
      if (!actor || !target || !mode) return false;
      if (isRootAdmin) return true;
      if (!actor.teamLeader) return false;
      if (!canManageTarget(actor, target)) return false;
      if (mode === "global") return false;
      return true;
    },
    [isRootAdmin, canManageTarget]
  );

  // Eylem durumları
  const [creating, setCreating] = useState(false);
  const [savingRole, setSavingRole] = useState({});
  const [savingPerm, setSavingPerm] = useState({});
  const [statusBusy, setStatusBusy] = useState({});

  // Genel dialog
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    message: "",
    actions: [],
  });
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const openDialog = ({
    title = t("users:info"),
    message = "",
    variant = "primary",
  }) =>
    setDialog({
      open: true,
      title,
      message,
      actions: [
        {
          label: t("users:dialogOK"),
          variant,
          onClick: closeDialog,
          autoFocus: true,
        },
      ],
    });
  const showSuccess = (msg) =>
    openDialog({ title: t("users:done"), message: msg, variant: "primary" });
  const showInfo = (msg) =>
    openDialog({ title: t("users:warning"), message: msg, variant: "primary" });
  const showError = (msg) =>
    openDialog({ title: t("users:error"), message: msg, variant: "danger" });

  // Onay diyaloğu
  const confirmDialog = ({
    title = t("users:confirm"),
    message = "",
    confirmText = t("users:confirm"),
    cancelText = t("users:cancel"),
    variant = "primary",
  }) =>
    new Promise((resolve) => {
      setDialog({
        open: true,
        title,
        message,
        actions: [
          {
            label: cancelText,
            variant: "secondary",
            onClick: () => {
              closeDialog();
              resolve(false);
            },
          },
          {
            label: confirmText,
            variant,
            onClick: () => {
              closeDialog();
              resolve(true);
            },
            autoFocus: true,
          },
        ],
      });
    });

  // Takım ayarları modal state (mevcut kullanıcı için)
  const [teamModal, setTeamModal] = useState({
    open: false,
    user: null,
    teamName: "",
    isLeader: false,
    saving: false,
    error: "",
  });

  // Yeni kullanıcı formu için takım seçimi modalı
  const [newUserTeamModal, setNewUserTeamModal] = useState({
    open: false,
    teamName: "",
    isLeader: false,
  });

  // Takım işlemleri wizard state
  const [teamOps, setTeamOps] = useState({
    open: false,
    step: "choice", // 'choice' | 'create_form' | 'merge_pick_sources' | 'merge_how' | 'merge_target_new' | 'merge_target_existing'
    saving: false,
    error: "",
  });
  const [mergeSources, setMergeSources] = useState([]);
  const [mergeMode, setMergeMode] = useState(null); // 'new' | 'existing'
  const [mergeTargetExisting, setMergeTargetExisting] = useState("");
  const [mergeTargetNew, setMergeTargetNew] = useState("");

  // "Yeni Takım" akışı için seçimler
  const [assignFilterTeam, setAssignFilterTeam] = useState(""); // opsiyonel filtre
  const [assignSelectedUserIds, setAssignSelectedUserIds] = useState([]); // checkbox çoklu seçim

  // Parola sıfırlama
  const [resetModal, setResetModal] = useState({
    open: false,
    user: null,
    newPassword: "",
    confirmPassword: "",
    error: "",
    saving: false,
  });

  // Silme onayı
  const [confirmDelete, setConfirmDelete] = useState({
    open: false,
    user: null,
    deleting: false,
  });

  // Müşteri tablosu politikası (kalıcı) modal state
  const [customerPolicy, setCustomerPolicy] = useState({
    open: false,
    userId: "",
    mode: "leader", // 'leader' | 'global' | 'self' | 'none'
    note: "",
    filterTeam: "",
    saving: false,
    error: "",
  });

  // Kimler bu modalı kullanabilir? (root admin veya takım lideri)
  const canManageCustomerPolicy = isRootAdmin || !!currentUser?.teamLeader;

  // ---------------- Yardımcılar (state’lerden sonra) ----------------

  const writeGroups = (obj) => {
    const safe = obj || {};
    sessionStorage.setItem("teamGroups", JSON.stringify(safe));
    setGroupsMap(safe);
  };

  const fullPathOf = useCallback(
    (teamName) => {
      if (!teamName) return "";
      const parts = getTeamPath(teamName, groupsMap);
      return parts.join("/");
    },
    [groupsMap]
  );

  const teamTabs = useMemo(() => {
    const roots = new Set();
    (users || []).forEach((u) => {
      const full = fullPathOf(u.team);
      const root = getRoot(full);
      roots.add(root);
    });
    return Array.from(roots).sort((a, b) => a.localeCompare(b, "tr"));
  }, [users, fullPathOf]);

  const toggleSection = (userId, section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [section]: !prev[userId]?.[section],
      },
    }));
  };

  const explainCreateBlocked = () => {
    if (password !== confirmPassword) {
      showError(t("users:passwordsMismatch"));
      return;
    }
    if (!PWD_RE.test(password || "")) {
      showError(t("users:passwordPolicy"));
      return;
    }
    if (!username.trim()) {
      showInfo(t("users:usernameMissing"));
      return;
    }
    if (!password.trim()) {
      showInfo(t("users:passwordMissing"));
      return;
    }
    const isDuplicate = users.some(
      (u) => u.username?.toLowerCase() === username.trim().toLowerCase()
    );
    if (isDuplicate) {
      showError(t("users:usernameAlreadyExists"));
      return;
    }
  };

  const validateCreatePassword = () => {
    if (!password) return;
    if (!PWD_RE.test(password)) {
      showError(t("users:passwordPolicy"));
    }
  };

  const validatePasswordsMatch = () => {
    if (!password || !confirmPassword) return;
    if (password !== confirmPassword) {
      showError(t("users:passwordsMismatch"));
    }
  };

  // ---- USERS: tek yerden refetch fonksiyonu ----
  const refetchUsers = useCallback(async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE}/users`, {
        withCredentials: true,
      });
      const transformed = (res.data || []).map((user) => ({
        ...user,
        team: normPath(user.team),
        permissions: user.permissionsMap || {
          full: false,
          general: false,
          regions: false,
          content: false,
          users: false,
          mail: false,
          delete: false,
          database: false,
        },
      }));
      setUsers(transformed);
    } catch (err) {
      console.error(t("users:usersFetchFail"), err);
    }
  }, [t]);

  // ---------------- Effect'ler ----------------

  useEffect(() => {
    const tmo = setTimeout(() => setDebouncedQuery(searchQuery), 2000);
    return () => clearTimeout(tmo);
  }, [searchQuery]);

  useEffect(() => {
    setGroupsMap(readGroups());
  }, []);

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        setCurrentUser(data);
        const teamNorm = normPath(data?.team ?? "");
        const defaultRoot = teamNorm
          ? getRoot(fullPathOf(teamNorm))
          : "—Takımsız—";
        setSelectedTeam(defaultRoot);
        setOpenTeam(defaultRoot);
      })
      .catch((err) => {
        console.error("Me verisi alınamadı", err);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refetchUsers();
  }, [refetchUsers]);

  useRefetchOnUpdate(
    ["users", "teams", "policies"],
    () => {
      refetchUsers();
    },
    { debounceMs: 150 }
  );

  useEffect(() => {
    const fromUsers = Array.from(
      new Set((users || []).map((u) => normPath(u.team)).filter(Boolean))
    );

    const stored = sessionStorage.getItem("customTeams");
    const added = stored ? JSON.parse(stored) : [];

    const uniq = Array.from(
      new Map(
        [...fromUsers, ...added].map((t) => [t.toLocaleLowerCase("tr-TR"), t])
      ).values()
    ).sort((a, b) => a.localeCompare(b, "tr"));

    setTeams(uniq);

    const groups = readGroups();
    setTeamRoots(buildTree(uniq, groups));
  }, [users]);

  const teamTree = useMemo(
    () => buildCompleteTeamTree(teams, users),
    [teams, users]
  );

  useEffect(() => {
    const toOpen = new Set();

    if (filterTeam && filterTeam !== "Tümü") {
      pathKeysOf(filterTeam).forEach((k) => toOpen.add(k));
    }

    if (filterUserId) {
      const u = users.find((x) => x.id === filterUserId);
      if (u) pathKeysOf(u.team).forEach((k) => toOpen.add(k));
    }

    const q = (debouncedQuery || "").toLowerCase();
    if (q) {
      users
        .filter((u) => (u.username || "").toLowerCase().includes(q))
        .forEach((u) => pathKeysOf(u.team).forEach((k) => toOpen.add(k)));

      const visit = (n) => {
        const name = (n.name || "").toLowerCase();
        const path = (n.path || "").toLowerCase();
        if (name.includes(q) || path.includes(q)) {
          if (n.path) pathKeysOf(n.path).forEach((k) => toOpen.add(k));
          else toOpen.add("__UNASSIGNED__");
        }
        (n.children || []).forEach(visit);
      };
      teamTree.forEach(visit);
    }

    if (toOpen.size === 0) return;

    setOpenNodes((prev) => {
      const next = { ...prev };
      toOpen.forEach((k) => (next[k] = true));
      return next;
    });
  }, [filterTeam, filterUserId, debouncedQuery, users, teamTree]);

  // ---------------- Handlers ----------------
  const handleDeleteTeam = async () => {
    const dp = normPath(deleteTeamName);
    if (!dp) {
      showInfo(t("users:deletePickInfo"));
      return;
    }

    const msg =
      `${t("users:deletePickTitle")}: “${dp}”\n` +
      `• ${t("users:deleteImpactDirect", { count: deleteImpact.exact })}\n` +
      `• ${t("users:deleteImpactDesc", { count: deleteImpact.desc })}\n` +
      `${t("users:deleteImpactNote")}`;
    const ok = await confirmDialog({
      title: t("users:deleteConfirmTitle"),
      message: msg,
      confirmText: t("users:deleteConfirmBtn"),
      variant: "danger",
    });
    if (!ok) return;

    setTeamOps((m) => ({ ...m, saving: true, error: "" }));
    try {
      const base = import.meta.env.VITE_API_BASE;
      const exactUsers = users.filter((u) => normPath(u.team) === dp);
      const descUsers = users.filter((u) => {
        const tpath = normPath(u.team);
        return tpath && tpath.startsWith(dp + "/");
      });

      await Promise.all([
        ...exactUsers.map((u) =>
          axios.patch(
            `${base}/users/${u.id}`,
            { team: null, teamLeader: false },
            { withCredentials: true }
          )
        ),
        ...descUsers.map((u) =>
          axios.patch(
            `${base}/users/${u.id}`,
            { team: normPath(u.team).slice(dp.length + 1) },
            { withCredentials: true }
          )
        ),
      ]);

      setUsers((prev) =>
        prev.map((u) => {
          const tpath = normPath(u.team);
          if (!tpath) return u;
          if (tpath === dp) return { ...u, team: "", teamLeader: false };
          if (tpath.startsWith(dp + "/"))
            return { ...u, team: tpath.slice(dp.length + 1) };
          return u;
        })
      );

      showSuccess(t("users:teamDeleted"));
      notifyUpdate("users");
      notifyUpdate("teams");

      setTeamOps({ open: false, step: "choice", saving: false, error: "" });
      setDeleteTeamName("");
    } catch (err) {
      setTeamOps((m) => ({
        ...m,
        saving: false,
        error: String(err?.response?.data || err?.message || err),
      }));
    }
  };

  const handleCreate = async () => {
    const finalRole = role === t("users:roleOther") ? customRole : role;

    if (!finalRole || !finalRole.trim()) {
      showInfo(t("users:roleMissing", { username: username || "—" }));
      return;
    }

    const ok = await confirmDialog({
      title: t("users:confirmCreateTitle"),
      message: t("users:confirmCreateMsg", { username }),
      confirmText: t("users:createAndAssign").replace(
        /.+/,
        t("users:addUser") || "Ekle"
      ),
    });
    if (!ok) return;

    setCreating(true);

    const PERM_KEYS = [
      "full",
      "general",
      "regions",
      "content",
      "users",
      "mail",
      "delete",
      "database",
    ];
    const basePerms = PERM_KEYS.reduce((acc, k) => {
      acc[k] = !!(permissions && permissions[k]);
      return acc;
    }, {});
    const finalPerms = basePerms.full
      ? PERM_KEYS.reduce((acc, k) => ((acc[k] = true), acc), {})
      : basePerms;
    if (!newUserTeamModal?.isLeader) {
      finalPerms.users = false;
    }
    try {
      const createPayload = {
        username,
        password,
        role: finalRole,
        permissions: finalPerms,
        active: true,
      };

      const tname = normPath(newUserTeamModal.teamName || "");
      if (tname) createPayload.team = tname;
      if (newUserTeamModal.isLeader) createPayload.teamLeader = true;

      const response = await fetch(`${import.meta.env.VITE_API_BASE}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(createPayload),
      });

      if (!response.ok) {
        const msg = await response.text().catch(() => "");
        throw new Error(msg || t("users:usersFetchFail"));
      }

      const newUser = await response.json();
      setUsers((prev) => [
        ...prev,
        {
          ...newUser,
          team: normPath(newUser.team),
          permissions: newUser.permissionsMap || finalPerms,
        },
      ]);
      showSuccess(t("users:createdUser"));
      notifyUpdate("users");
      if (newUserTeamModal.teamName) notifyUpdate("teams");

      setUsername("");
      setPassword("");
      setConfirmPassword("");
      setRole("");
      setCustomRole("");
      setPermissions({
        full: false,
        general: false,
        regions: false,
        content: false,
        users: false,
        mail: false,
        delete: false,
        database: false,
      });
      setNewUserTeamModal({ open: false, teamName: "", isLeader: false });
    } catch (error) {
      showError(error.message);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRole = async (user) => {
    const oldRole = backupUser?.id === user.id ? backupUser.role : user.role;
    const newRole = user.role;

    if ((oldRole || "") === (newRole || "")) {
      showInfo(
        t("users:roleAlreadySame", {
          username: user.username,
          role: newRole || "-",
        })
      );
      return;
    }

    const ok = await confirmDialog({
      title: t("users:confirm"),
      message: t("users:roleChangeConfirm", {
        username: user.username,
        oldRole: oldRole || "-",
        newRole: newRole || "-",
      }),
      confirmText: t("users:update"),
    });
    if (!ok) return;

    setSavingRole((s) => ({ ...s, [user.id]: true }));
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE}/users/${user.id}`,
        { role: user.role },
        { withCredentials: true }
      );
      setEditingRoleUserId(null);
      showSuccess(t("users:roleSaved"));
      notifyUpdate("users");
    } catch (err) {
      showError(t("users:roleSaveFailed"));
      console.error(err);
    } finally {
      setSavingRole((s) => ({ ...s, [user.id]: false }));
    }
  };

  const handleSavePermissions = async (user) => {
    const before =
      backupUser?.id === user.id ? backupUser.permissions : user.permissions;
    const after = user.permissions;

    const changedKeys = Object.keys({ ...before, ...after }).filter(
      (k) => (before?.[k] || false) !== (after?.[k] || false)
    );
    if (changedKeys.length === 0) {
      showInfo(t("users:permsNoChange", { username: user.username }));
      return;
    }

    const human = {
      full: t("users:permTam"),
      general: t("users:permGeneral"),
      regions: t("users:permRegions"),
      content: t("users:permContent"),
      users: t("users:permUsers"),
      mail: t("users:permMail"),
      delete: t("users:permDelete"),
      database: t("users:permDatabase"),
    };
    const changedText = changedKeys.map((k) => human[k] || k).join(", ");

    const includesMail = changedKeys.includes("mail");
    const actorIsLeader = !isRootAdmin && !!currentUser?.teamLeader;

    const ok = await confirmDialog({
      title: t("users:permsChangedConfirmTitle"),
      message: t("users:permsChangedConfirmMsg", {
        username: user.username,
        changes: changedText,
      }),
      confirmText: t("users:update"),
    });
    if (!ok) return;

    if (!user?.teamLeader) {
      user.permissions = { ...user.permissions, users: false };
    }

    setSavingPerm((s) => ({ ...s, [user.id]: true }));
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE}/users/${user.id}`,
        { permissions: user.permissions },
        { withCredentials: true }
      );

      setEditingUserId(null);
      showSuccess(t("users:permsSaved"));
      notifyUpdate("users");

      if (actorIsLeader && includesMail) {
        showInfo(t("users:leaderMailInfo"));
      }
    } catch (err) {
      showError(t("users:permsSaveFailed"));
      console.error(err);
    } finally {
      setSavingPerm((s) => ({ ...s, [user.id]: false }));
    }
  };

  // 👉 Toplu Aktif/Pasif
  const handleBulkSetActive = async (targetActive) => {
    if (bulkSelected.size === 0) return;

    const names =
      users
        .filter((u) => bulkSelected.has(u.id))
        .map((u) => u.username)
        .slice(0, 5)
        .join(", ") +
      (bulkSelected.size > 5
        ? ` ${t("users:and", { defaultValue: "ve" })} ${
            bulkSelected.size - 5
          } ${t("users:usersLabel").toLowerCase()}`
        : "");

    const ok = await confirmDialog({
      title: targetActive
        ? t("users:bulkMakeActive")
        : t("users:bulkMakePassive"),
      message: `${t("users:bulkStatusHelp", {
        count: bulkSelected.size,
      })}\n${names}`,
      confirmText: t("users:update"),
    });
    if (!ok) return;

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/users/bulk/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            ids: Array.from(bulkSelected),
            active: !!targetActive,
          }),
        }
      );
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || "Bulk status update failed");
      }

      setUsers((prev) =>
        prev.map((u) =>
          bulkSelected.has(u.id) && u.role?.toLowerCase() !== "admin"
            ? { ...u, active: !!targetActive }
            : u
        )
      );
      setBulkSelected(new Set());
      showSuccess(t("users:statusSaved"));
      notifyUpdate("users");
    } catch (e) {
      showError(String(e?.message || e));
    }
  };

  const handleToggleStatus = async (user, targetActive) => {
    if (user.active === targetActive) {
      showInfo(
        t("users:statusAlready", {
          username: user.username,
          status: targetActive
            ? t("users:statusActive")
            : t("users:statusPassive"),
        })
      );
      return;
    }

    const ok = await confirmDialog({
      title: t("users:confirm"),
      message: t("users:statusChangeConfirm", {
        username: user.username,
        status: targetActive
          ? t("users:statusActive")
          : t("users:statusPassive"),
      }),
      confirmText: t("users:update"),
    });
    if (!ok) return;

    setStatusBusy((s) => ({ ...s, [user.id]: true }));
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE}/users/${user.id}`,
        { active: targetActive },
        { withCredentials: true }
      );

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, active: targetActive } : u))
      );
      showSuccess(t("users:statusSaved"));
      notifyUpdate("users");
    } catch (err) {
      showError(t("users:statusSaveFailed"));
      console.error(err);
    } finally {
      setStatusBusy((s) => ({ ...s, [user.id]: false }));
    }
  };

  const handlePermissionChange = (id, key) => {
    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== id) return user;

        let updated = { ...user.permissions, [key]: !user.permissions[key] };

        if (key === "full") {
          if (!user.permissions.full) {
            updated = {
              full: true,
              general: true,
              regions: true,
              content: true,
              users: true,
              mail: true,
              delete: true,
              database: true,
            };
          } else {
            updated = {
              full: false,
              general: false,
              regions: false,
              content: false,
              users: false,
              mail: false,
              delete: false,
              database: false,
            };
          }
        } else {
          if (user.permissions.full) {
            updated.full = false;
          }
        }

        return { ...user, permissions: updated };
      })
    );
  };
  // Seçilen kullanıcı için BE'den mevcut politika getir
  const fetchCustomerPolicyFor = async (userId) => {
    if (!userId) return { mode: "leader", note: "" };
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/users/${userId}/customer-policy`,
        { credentials: "include" }
      );
      if (res.status === 204) return { mode: "leader", note: "" }; // kayıt yoksa varsayılan
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || t("users:policySaveFail"));
      }
      const data = await res.json();
      return { mode: data.mode || "leader", note: data.note || "" };
    } catch (e) {
      console.error(e);
      showError(String(e?.message || e) || t("users:policySaveFail"));
      return { mode: "leader", note: "" };
    }
  };

  // Politika kaydet (PUT)
  const saveCustomerPolicy = async () => {
    if (!customerPolicy.userId) {
      setCustomerPolicy((m) => ({
        ...m,
        error: t("users:policyPickUserError"),
      }));
      return;
    }

    const picked = users.find((u) => u.id === customerPolicy.userId);
    if (picked && picked.role === "admin" && String(picked.id) === ROOT_UUID) {
      setCustomerPolicy((m) => ({
        ...m,
        error: t("users:policyRootBlocked"),
      }));
      return;
    }

    setCustomerPolicy((m) => ({ ...m, saving: true, error: "" }));
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/users/${
          customerPolicy.userId
        }/customer-policy`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            mode: customerPolicy.mode,
            note: (customerPolicy.note || "").trim(),
          }),
        }
      );
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || t("users:policySaveFail"));
      }
      showSuccess(t("users:policySaved"));
      notifyUpdate("policies");

      setCustomerPolicy({
        open: false,
        userId: "",
        mode: "leader",
        note: "",
        filterTeam: "",
        saving: false,
        error: "",
      });
    } catch (err) {
      setCustomerPolicy((m) => ({
        ...m,
        saving: false,
        error: String(err?.message || err) || t("users:policySaveFail"),
      }));
    }
  };

  // Politika sıfırla (DELETE)
  const resetCustomerPolicy = async () => {
    if (!customerPolicy.userId) {
      setCustomerPolicy((m) => ({
        ...m,
        error: t("users:policyPickUserError"),
      }));
      return;
    }
    setCustomerPolicy((m) => ({ ...m, saving: true, error: "" }));
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/users/${
          customerPolicy.userId
        }/customer-policy`,
        { method: "DELETE", credentials: "include" }
      );
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || t("users:policyResetFail"));
      }
      setCustomerPolicy((m) => ({
        ...m,
        mode: "leader",
        note: "",
        saving: false,
      }));
      showSuccess(t("users:policyResetDone"));
      notifyUpdate("policies");
    } catch (err) {
      setCustomerPolicy((m) => ({
        ...m,
        saving: false,
        error: String(err?.message || err) || t("users:policyResetFail"),
      }));
    }
  };

  const openResetModal = (user) => {
    setResetModal({
      open: true,
      user,
      newPassword: "",
      confirmPassword: "",
      error: "",
      saving: false,
    });
  };

  const closeResetModal = () => {
    setResetModal({
      open: false,
      user: null,
      newPassword: "",
      confirmPassword: "",
      error: "",
      saving: false,
    });
  };

  const handlePasswordReset = async () => {
    const ok = await confirmDialog({
      title: t("users:resetPwdTitle", {
        username: resetModal.user?.username || "",
      }),
      message: t("users:confirm"),
      confirmText: t("users:pwdSave"),
    });
    if (!ok) return;

    if (!resetModal.newPassword || !resetModal.confirmPassword) {
      setResetModal((prev) => ({ ...prev, error: t("users:passwordMissing") }));
      return;
    }
    if (resetModal.newPassword !== resetModal.confirmPassword) {
      setResetModal((prev) => ({ ...prev, error: t("users:pwdMismatch") }));
      return;
    }
    setResetModal((prev) => ({ ...prev, saving: true }));

    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE}/users/${resetModal.user.id}/password`,
        {
          newPassword: resetModal.newPassword,
          confirmPassword: resetModal.confirmPassword,
        },
        { withCredentials: true }
      );
      showSuccess(t("users:pwdSaved"));
      notifyUpdate("users");

      setResetModal((prev) => ({ ...prev, saving: false }));
      closeResetModal();
    } catch (err) {
      const msg = err.response?.data || t("users:pwdSaveFail");
      setResetModal((prev) => ({ ...prev, error: msg, saving: false }));
    }
  };

  const deleteUser = (id) => {
    const u = users.find((x) => x.id === id);
    setConfirmDelete({ open: true, user: u || null, deleting: false });
  };

  const performDelete = async () => {
    setConfirmDelete((prev) => ({ ...prev, deleting: true }));

    const id = confirmDelete.user?.id;
    if (!id) return;

    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE}/users/${id}`, {
        withCredentials: true,
      });
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setConfirmDelete({ open: false, user: null, deleting: false });
      showSuccess(t("users:deleted"));
      notifyUpdate("users");
    } catch (err) {
      const msg = err.response?.data || t("users:deleteFailed");
      setConfirmDelete({ open: false, user: null, deleting: false });
      showError(msg);
    }
  };

  // ---------------- Render ----------------

  const addDisabled =
    creating ||
    !username.trim() ||
    !password.trim() ||
    password !== confirmPassword ||
    !PWD_RE.test(password) ||
    users.some(
      (u) => u.username?.toLowerCase() === username.trim().toLowerCase()
    );

  // Yeni takım akışı: kullanıcı listesi (filtreye göre)
  const assignCandidates = useMemo(() => {
    const list =
      assignFilterTeam && assignFilterTeam !== "Tümü"
        ? users.filter((u) => normPath(u.team) === normPath(assignFilterTeam))
        : users;
    return list.sort((a, b) =>
      (a.username || "").localeCompare(b.username || "", "tr")
    );
  }, [assignFilterTeam, users]);

  // Kullanıcı dropdown için: seçilen takımdaki kullanıcılar
  const usersOfSelectedTeam = useMemo(() => {
    const list =
      filterTeam && filterTeam !== "Tümü"
        ? users.filter((u) => normPath(u.team) === normPath(filterTeam))
        : [];
    return list.sort((a, b) =>
      (a.username || "").localeCompare(b.username || "", "tr")
    );
  }, [filterTeam, users]);

  // Müşteri Tablosu İşlemleri modalı için: takıma göre süzülmüş kullanıcı listesi
  const policyUsersList = useMemo(() => {
    const base = customerPolicy.filterTeam
      ? users.filter(
          (u) => normPath(u.team) === normPath(customerPolicy.filterTeam)
        )
      : users;

    // Root admin hepsini görür; lider sadece yönetebildiklerini
    const manageable = isRootAdmin
      ? base
      : base.filter((u) => canManageTarget(currentUser, u));

    return manageable
      .slice()
      .sort((a, b) => (a.username || "").localeCompare(b.username || "", "tr"));
  }, [
    customerPolicy.filterTeam,
    users,
    isRootAdmin,
    currentUser,
    canManageTarget,
  ]);

  // --- Müşteri politikası radyo butonları için izin hesaplayıcılar ---
  const pickedUser = useMemo(
    () => users.find((x) => x.id === customerPolicy.userId),
    [users, customerPolicy.userId]
  );

  const canSetLeader = useMemo(
    () =>
      !!(pickedUser && isModeAllowedByActor(currentUser, pickedUser, "leader")),
    [pickedUser, currentUser, isModeAllowedByActor]
  );
  const canSetGlobal = useMemo(
    () =>
      !!(pickedUser && isModeAllowedByActor(currentUser, pickedUser, "global")),
    [pickedUser, currentUser, isModeAllowedByActor]
  );
  const canSetSelf = useMemo(
    () =>
      !!(pickedUser && isModeAllowedByActor(currentUser, pickedUser, "self")),
    [pickedUser, currentUser, isModeAllowedByActor]
  );
  const canSetNone = useMemo(
    () =>
      !!(pickedUser && isModeAllowedByActor(currentUser, pickedUser, "none")),
    [pickedUser, currentUser, isModeAllowedByActor]
  );

  // Takım değişince kullanıcı seçimini sıfırla
  useEffect(() => {
    setFilterUserId("");
  }, [filterTeam]);

  if (noAccess) {
    return (
      <div className={styles.panel}>
        <div style={{ padding: 16, color: "#b00020" }}>
          {t("users:noAccess")}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.panel}>
      {/* Üst bar */}
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {/* Takım İşlemleri → sadece ROOT ADMIN */}
        {isRootAdmin && (
          <button
            className={styles.addUsers}
            onClick={() =>
              setTeamOps({
                open: true,
                step: "choice",
                saving: false,
                error: "",
              })
            }
            title={t("users:teamOps")}
          >
            {t("users:teamOps")}
          </button>
        )}

        {/* Müşteri Tablosu İşlemleri → root admin VEYA lider */}
        {canManageCustomerPolicy && (
          <button
            className={styles.addUsers}
            onClick={() => {
              setCustomerPolicy({
                open: true,
                userId: "",
                mode: "leader",
                note: "",
                filterTeam: "",
                saving: false,
                error: "",
              });
            }}
            title={t("users:customerPolicyOps")}
            disabled={!canManageCustomerPolicy}
          >
            {t("users:customerPolicyOps")}
          </button>
        )}

        {/* Yeni Kullanıcı Ekle → root admin VEYA lider */}
        {(isRootAdmin || isLeader) && (
          <button
            onClick={() => setShowCreateForm((prev) => !prev)}
            className={`${styles.toggleFormBtn} ${
              showCreateForm ? styles.hideForm : styles.showForm
            }`}
          >
            {showCreateForm
              ? t("users:newUserToggleHide")
              : t("users:newUserToggleShow")}
          </button>
        )}
      </div>

      {/* Bulk durum butonları → sadece ROOT ADMIN */}
      {isRootAdmin && bulkSelected.size > 0 && (
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            marginBottom: 8,
          }}
        >
          <button
            className={styles.addUsers}
            onClick={() => setBulkStatusModal({ open: true })}
            title={t("users:bulkStatusTitle")}
            aria-haspopup="dialog"
            aria-expanded={bulkStatusModal.open ? "true" : "false"}
          >
            {t("users:bulkStatusOpenBtn", { count: bulkSelected.size })}
          </button>
        </div>
      )}

      {(isRootAdmin || isLeader) && (
        <div
          className={`${styles.createUserContainer} ${
            showCreateForm ? styles.showFormArea : styles.hideFormArea
          }`}
        >
          <h2>{t("users:createUserTitle")}</h2>
          <div className={styles.form}>
            <input
              type="text"
              placeholder={t("users:usernamePh")}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            <div className={styles.passwordWrapper}>
              <input
                type={showPassword ? "text" : "password"}
                placeholder={t("users:pwdPh")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={validateCreatePassword}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className={styles.eyeButton}
                title={showPassword ? t("users:hidePwd") : t("users:showPwd")}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <div className={styles.passwordWrapper}>
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder={t("users:pwd2Ph")}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={validatePasswordsMatch}
              />

              {username &&
                users.some(
                  (u) =>
                    u.username?.toLowerCase() === username.trim().toLowerCase()
                ) && (
                  <div style={{ color: "#e74c3c", fontSize: ".9rem" }}>
                    {t("users:usernameAlreadyExists")}
                  </div>
                )}

              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className={styles.eyeButton}
                title={
                  showConfirmPassword
                    ? t("users:hidePwd2")
                    : t("users:showPwd2")
                }
              >
                {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={styles.roleSelect}
            >
              <option value="">{t("users:roleSelect")}</option>
              <option value="Yönetici">{t("users:roleAdmin")}</option>
              <option value="Temsilci">{t("users:roleAgent")}</option>
              <option value="Diğer">{t("users:roleOther")}</option>
            </select>

            {role === "Diğer" && (
              <input
                type="text"
                placeholder={t("users:otherRoleInput")}
                className={styles.otherRoleInput}
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
              />
            )}

            {/* Yeni: Takım seçimi butonu (modal açar) */}
            <div className={styles.formRow}>
              <button
                type="button"
                className={styles.permissionUpdateBtn}
                onClick={() =>
                  setNewUserTeamModal((m) => ({
                    ...m,
                    open: true,
                  }))
                }
                title={t("users:pickTeamForThisUser")}
              >
                {t("users:pickTeamForThisUser")}
              </button>
              {newUserTeamModal.teamName ? (
                <div style={{ fontSize: 13, opacity: 0.8, marginTop: 6 }}>
                  {t("users:selectedTeam")}{" "}
                  <strong>{newUserTeamModal.teamName}</strong>{" "}
                  {newUserTeamModal.isLeader && (
                    <span
                      style={{
                        marginLeft: 6,
                        padding: "2px 6px",
                        borderRadius: 10,
                        background: "#e8f5e9",
                        color: "#2e7d32",
                        fontSize: 12,
                      }}
                    >
                      {t("users:leader")}
                    </span>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    fontSize: 13,
                    opacity: 0.7,
                    marginTop: 6,
                    display: "flex",
                    justifySelf: "center",
                  }}
                >
                  {t("users:optionalPickTeam")}
                </div>
              )}
            </div>

            <div
              className={styles.addBtnWrap}
              style={{
                position: "relative",
                display: "inline-block",
                width: "auto",
              }}
            >
              <button
                className={styles.addUsers}
                onClick={handleCreate}
                disabled={addDisabled}
              >
                {creating ? <Spinner size={16} /> : t("users:addUser")}
              </button>

              {addDisabled && (
                <button
                  type="button"
                  className={styles.addUsersGhost}
                  onClick={explainCreateBlocked}
                  aria-label="Neden eklenemiyor?"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 2,
                    background: "transparent",
                    border: 0,
                    padding: 0,
                    margin: 0,
                    cursor: "not-allowed",
                  }}
                />
              )}
            </div>
          </div>

          <div className={styles.permissions}>
            <h3>{t("users:managePerms")}</h3>

            {isRootAdmin ? (
              <div className={styles.permissionGroup}>
                {/* ROOT: mevcut davranış */}
                <label>
                  <input
                    type="checkbox"
                    checked={permissions.full}
                    onChange={() =>
                      setPermissions({
                        full: !permissions.full,
                        general: false,
                        regions: false,
                        content: false,
                        users: false,
                        mail: false,
                        delete: false,
                        database: false,
                      })
                    }
                  />{" "}
                  {t("users:permTam")}
                </label>
                {!permissions.full && (
                  <>
                    {[
                      "general",
                      "regions",
                      "content",
                      "users",
                      "mail",
                      "delete",
                      "database",
                    ].map((key) => (
                      <label key={key}>
                        <input
                          type="checkbox"
                          checked={permissions[key]}
                          onChange={() =>
                            setPermissions((p) => ({ ...p, [key]: !p[key] }))
                          }
                          disabled={
                            key === "users" &&
                            (newUserTeamModal?.isLeader ? false : true)
                          }
                          title={
                            key === "users" && !isLeader
                              ? t("users:usersPermLocked")
                              : undefined
                          }
                        />
                        {
                          {
                            general: t("users:permGeneral"),
                            regions: t("users:permRegions"),
                            content: t("users:permContent"),
                            users: t("users:permUsers"),
                            mail: t("users:permMail"),
                            delete: t("users:permDelete"),
                            database: t("users:permDatabase"),
                          }[key]
                        }
                      </label>
                    ))}
                  </>
                )}
              </div>
            ) : (
              // LİDER: sadece 3 izin; "Tam Yetki" yok
              <div className={styles.permissionGroup}>
                {ALLOWED_LEADER_PERMS.map((key) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={permissions[key]}
                      onChange={() =>
                        setPermissions((p) => ({ ...p, [key]: !p[key] }))
                      }
                    />
                    {
                      {
                        mail: t("users:permMail"),
                        delete: t("users:permDelete"),
                        database: t("users:permDatabase"),
                      }[key]
                    }
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============ ARAMA + FİLTRELER ============ */}
      {isRootAdmin && (
        <>
          <div
            style={{
              margin: "12px 0 8px",
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <input
              type="text"
              placeholder={t("users:searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              style={{ maxWidth: 360 }}
              title="Arama 2 sn sonra tetiklenir (debounce)"
            />

            {/* Takım Dropdown */}
            <select
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
              className={styles.roleSelect}
              title={
                filterTeam === t("users:allTeamsOption")
                  ? `${t("users:allTeamsOption")}: ${users.length}`
                  : `${filterTeam} – ${teamUserCounts[filterTeam] || 0} ${t(
                      "users.usersLabel"
                    ).toLowerCase()}`
              }
            >
              <option
                value="Tümü"
                title={`${t("users:allTeamsOption")}: ${users.length}`}
              >
                {t("users:allTeamsOption")} ({users.length})
              </option>
              {teams.map((tname) => (
                <option
                  key={tname}
                  value={tname}
                  title={`${tname} – ${teamUserCounts[tname] || 0} ${t(
                    "users.usersLabel"
                  ).toLowerCase()}`}
                >
                  {tname} ({teamUserCounts[tname] || 0})
                </option>
              ))}
            </select>

            {/* Kullanıcı Dropdown (seçili takımdaki kullanıcılar) */}
            <select
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className={styles.roleSelect}
              disabled={filterTeam === "Tümü"}
              title={
                filterTeam === "Tümü"
                  ? t("users:allTeamsOption")
                  : t("users:usersLabel")
              }
            >
              <option value="">{t("users:userOptionAll")}</option>
              {usersOfSelectedTeam.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {/* ============ AĞAÇ TABANLI AKORDEON ============ */}
      {teamTree.map((node) => (
        <TeamAccordion
          key={node.path || node.name}
          node={node}
          openNodes={openNodes}
          toggleNode={toggleNode}
          // filtre & arama
          selectedFilterTeam={filterTeam}
          selectedFilterUserId={filterUserId}
          debouncedQuery={debouncedQuery}
          expandedSections={expandedSections}
          toggleSection={toggleSection}
          isRootAdmin={isRootAdmin}
          styles={styles}
          fullPathOf={fullPathOf}
          bulkSelected={bulkSelected}
          setBulkSelected={setBulkSelected}
          handleSaveRole={handleSaveRole}
          handleSavePermissions={handleSavePermissions}
          handleToggleStatus={handleToggleStatus}
          handlePermissionChange={handlePermissionChange}
          openResetModal={openResetModal}
          deleteUser={deleteUser}
          setBackupUser={setBackupUser}
          setEditingUserId={setEditingUserId}
          setEditingRoleUserId={setEditingRoleUserId}
          backupUser={backupUser}
          savingPerm={savingPerm}
          savingRole={savingRole}
          statusBusy={statusBusy}
          currentUser={currentUser}
          users={users}
          setUsers={setUsers}
          customRoleUserIds={customRoleUserIds}
          setCustomRoleUserIds={setCustomRoleUserIds}
          teamModal={teamModal}
          setTeamModal={setTeamModal}
          // EKLENDİ
          editingUserId={editingUserId}
          editingRoleUserId={editingRoleUserId}
        />
      ))}

      {/* Mevcut kullanıcı için Takım ayarları modal */}
      <CenteredModal
        open={teamModal.open}
        title={t("users:teamModalTitle", {
          username: teamModal.user?.username || "",
        })}
        onClose={() =>
          setTeamModal({
            open: false,
            user: null,
            teamName: "",
            isLeader: false,
            saving: false,
            error: "",
          })
        }
        size="sm"
        actions={[
          {
            label: t("users:dialogClose"),
            variant: "secondary",
            onClick: () =>
              setTeamModal({
                open: false,
                user: null,
                teamName: "",
                isLeader: false,
                saving: false,
                error: "",
              }),
            disabled: teamModal.saving,
          },
          {
            label: teamModal.saving ? t("users:updating") : t("users:update"),
            variant: "primary",
            autoFocus: true,
            disabled: teamModal.saving,
            onClick: async () => {
              if (!teamModal.user) return;
              setTeamModal((m) => ({ ...m, saving: true, error: "" }));
              try {
                await axios.patch(
                  `${import.meta.env.VITE_API_BASE}/users/${teamModal.user.id}`,
                  {
                    team: teamModal.teamName || null,
                    teamLeader: !!teamModal.isLeader,
                  },
                  { withCredentials: true }
                );

                setUsers((prev) =>
                  prev.map((u) =>
                    u.id === teamModal.user.id
                      ? {
                          ...u,
                          team: normPath(teamModal.teamName || ""),
                          teamLeader: !!teamModal.isLeader,
                        }
                      : u
                  )
                );

                showSuccess(t("users:teamSaved"));
                notifyUpdate("users");
                notifyUpdate("teams");

                setTeamModal({
                  open: false,
                  user: null,
                  teamName: "",
                  isLeader: false,
                  saving: false,
                  error: "",
                });
              } catch (err) {
                const msg = err.response?.data || t("users:teamSaveFailed");
                setTeamModal((m) => ({
                  ...m,
                  saving: false,
                  error: String(msg),
                }));
              }
            },
          },
        ]}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <label
            style={{ fontWeight: 600, display: "block", textAlign: "center" }}
          >
            {t("users:teamName")}
          </label>
          <select
            value={teamModal.teamName || ""}
            onChange={(e) =>
              setTeamModal((m) => ({
                ...m,
                teamName: normPath(e.target.value),
              }))
            }
            className={styles.roleSelect}
          >
            <option value="">{t("users:teamNone")}</option>
            {teams
              .slice()
              .sort((a, b) => a.localeCompare(b, "tr"))
              .map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
          </select>

          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={teamModal.isLeader}
              onChange={(e) =>
                setTeamModal((m) => ({ ...m, isLeader: e.target.checked }))
              }
            />
            {t("users:isLeader")}
          </label>

          {teamModal.error && (
            <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
              {teamModal.error}
            </div>
          )}

          <div style={{ fontSize: 12, opacity: 0.75 }}>
            {t("users:teamNote")}
          </div>
        </div>
      </CenteredModal>

      {/* Yeni kullanıcı formu: Takım seç modal (sadece local state set eder) */}
      <CenteredModal
        open={newUserTeamModal.open}
        title={t("users:newUserTeamTitle")}
        onClose={() =>
          setNewUserTeamModal({ open: false, teamName: "", isLeader: false })
        }
        size="sm"
        actions={[
          {
            label: t("users:cancel"),
            variant: "secondary",
            onClick: () =>
              setNewUserTeamModal({
                open: false,
                teamName: newUserTeamModal.teamName || "",
                isLeader: newUserTeamModal.isLeader || false,
              }),
          },
          {
            label: t("users:ok"),
            variant: "primary",
            autoFocus: true,
            onClick: () => setNewUserTeamModal((m) => ({ ...m, open: false })),
          },
        ]}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <label style={{ fontWeight: 600, justifyContent: "center" }}>
            {t("users:teamName")}
          </label>
          <select
            value={newUserTeamModal.teamName || ""}
            onChange={(e) =>
              setNewUserTeamModal((m) => ({
                ...m,
                teamName: normPath(e.target.value),
              }))
            }
            className={styles.roleSelect}
          >
            <option value="">{t("users:notSelected")}</option>
            {teams
              .slice()
              .sort((a, b) => a.localeCompare(b, "tr"))
              .map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
          </select>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={!!newUserTeamModal.isLeader}
            onChange={(e) =>
              setNewUserTeamModal((m) => ({
                ...m,
                isLeader: e.target.checked,
              }))
            }
          />
          {t("users:makeLeader")}
        </label>
        <datalist id="team-paths-create">
          {Array.from(
            new Set((users || []).map((u) => normPath(u.team)).filter(Boolean))
          )
            .sort((a, b) => a.localeCompare(b, "tr"))
            .map((p) => (
              <option key={p} value={p} />
            ))}
        </datalist>
      </CenteredModal>

      {/* Takım işlemleri wizard */}
      <CenteredModal
        open={teamOps.open}
        title={
          teamOps.step === "choice"
            ? t("users:wizardTitleMain")
            : teamOps.step === "create_form"
            ? t("users:wizardNewTeam")
            : teamOps.step === "merge_pick_sources"
            ? t("users:wizardMergePick")
            : teamOps.step === "merge_how"
            ? t("users:wizardMergeHow")
            : teamOps.step === "merge_target_new"
            ? t("users:wizardMergeTargetNew")
            : teamOps.step === "merge_target_existing"
            ? t("users:wizardMergeTargetExisting")
            : t("users:wizardDelete")
        }
        onClose={() => {
          setTeamOps({ open: false, step: "choice", saving: false, error: "" });
          setMergeSources([]);
          setMergeMode(null);
          setMergeTargetExisting("");
          setMergeTargetNew("");
          setNewTeamName("");
          setAssignFilterTeam("");
          setAssignSelectedUserIds([]);
        }}
        size="md"
        actions={
          teamOps.step === "choice"
            ? [
                {
                  label: t("users:cancel"),
                  variant: "secondary",
                  onClick: () => setTeamOps((m) => ({ ...m, open: false })),
                },
              ]
            : teamOps.step === "create_form"
            ? [
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({ ...m, step: "choice", error: "" })),
                },
                {
                  label: teamOps.saving
                    ? t("users:creatingAssigning")
                    : t("users:createAndAssign"),
                  variant: "primary",
                  autoFocus: true,
                  disabled: teamOps.saving,
                  onClick: async () => {
                    const name = (newTeamName || "").trim();
                    if (!name) {
                      showInfo(t("users:newTeamNameLabel"));
                      return;
                    }
                    if (assignSelectedUserIds.length === 0) {
                      const ok = await confirmDialog({
                        title: t("users:confirmCreateTitle"),
                        message: t("users:createNoUsersConfirm"),
                        confirmText: t("users:ok"),
                      });
                      if (!ok) return;
                    }

                    setTeamOps((m) => ({ ...m, saving: true, error: "" }));
                    try {
                      const next = Array.from(new Set([...teams, name])).sort(
                        (a, b) => a.localeCompare(b, "tr")
                      );
                      setTeams(next);
                      sessionStorage.setItem(
                        "customTeams",
                        JSON.stringify(next)
                      );

                      if (assignSelectedUserIds.length > 0) {
                        await Promise.all(
                          assignSelectedUserIds.map((uid) =>
                            axios.patch(
                              `${import.meta.env.VITE_API_BASE}/users/${uid}`,
                              { team: name },
                              { withCredentials: true }
                            )
                          )
                        );

                        setUsers((prev) =>
                          prev.map((u) =>
                            assignSelectedUserIds.includes(u.id)
                              ? { ...u, team: normPath(name) }
                              : u
                          )
                        );
                      }

                      showSuccess(
                        t("users:assignDone", {
                          team: name,
                          suffix: assignSelectedUserIds.length
                            ? t("users:assignSuffix", {
                                count: assignSelectedUserIds.length,
                              })
                            : ".",
                        })
                      );

                      setTeamOps({
                        open: false,
                        step: "choice",
                        saving: false,
                        error: "",
                      });
                      setNewTeamName("");
                      setAssignFilterTeam("");
                      setAssignSelectedUserIds([]);
                    } catch (err) {
                      setTeamOps((m) => ({
                        ...m,
                        saving: false,
                        error: String(
                          err?.response?.data || err?.message || err
                        ),
                      }));
                    }
                  },
                },
              ]
            : teamOps.step === "merge_pick_sources"
            ? [
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({ ...m, step: "choice", error: "" })),
                },
                {
                  label: t("users:next"),
                  variant: "primary",
                  autoFocus: true,
                  onClick: () => {
                    if (!mergeSources.length) {
                      showInfo(t("users:pickAtLeastOne"));
                      return;
                    }
                    setTeamOps((m) => ({ ...m, step: "merge_how", error: "" }));
                  },
                },
              ]
            : teamOps.step === "merge_how"
            ? [
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({
                      ...m,
                      step: "merge_pick_sources",
                      error: "",
                    })),
                },
              ]
            : teamOps.step === "merge_target_new"
            ? [
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({ ...m, step: "merge_how", error: "" })),
                },
                {
                  label: teamOps.saving
                    ? t("users:merging")
                    : t("users:mergeConfirm"),
                  variant: "primary",
                  autoFocus: true,
                  disabled: teamOps.saving,
                  onClick: async () => {
                    const name = (mergeTargetNew || "").trim();
                    if (!name) {
                      showInfo(t("users:newTargetName"));
                      return;
                    }
                    const ok = await confirmDialog({
                      title: t("users:confirm"),
                      message: t("users:mergeConfirm", {
                        count: mergeSources.length,
                        list: mergeSources.join(", "),
                        target: name,
                      }),
                      confirmText: t("users:ok"),
                    });
                    if (!ok) return;

                    setTeamOps((m) => ({ ...m, saving: true, error: "" }));
                    try {
                      await axios.post(
                        `${import.meta.env.VITE_API_BASE}/users/teams/merge`,
                        { sources: mergeSources, target: name },
                        { withCredentials: true }
                      );

                      const res = await axios.get(
                        `${import.meta.env.VITE_API_BASE}/users`,
                        { withCredentials: true }
                      );
                      const transformedUsers = res.data.map((user) => ({
                        ...user,
                        team: (user.team || "")
                          .trim()
                          .replace(/\s*>\s*/g, "/")
                          .replace(/\/+/g, "/")
                          .replace(/^\/|\/$/g, ""),
                        permissions: user.permissionsMap || {
                          full: false,
                          general: false,
                          regions: false,
                          content: false,
                          users: false,
                          mail: false,
                          delete: false,
                          database: false,
                        },
                      }));
                      setUsers(transformedUsers);

                      // ⬇️ local listeleri temizle/ekle
                      pruneCustomTeamsAfterMerge({
                        sources: mergeSources,
                        target: (mergeTargetNew || "").trim(),
                      });

                      showSuccess(t("users:merged"));
                      notifyUpdate("users");
                      notifyUpdate("teams");

                      setTeamOps({
                        open: false,
                        step: "choice",
                        saving: false,
                        error: "",
                      });
                      setMergeSources([]);
                      setMergeMode(null);
                      setMergeTargetExisting("");
                      setMergeTargetNew("");
                    } catch (err) {
                      setTeamOps((m) => ({
                        ...m,
                        saving: false,
                        error: String(
                          err?.response?.data || err?.message || err
                        ),
                      }));
                    }
                  },
                },
              ]
            : teamOps.step === "merge_target_existing"
            ? [
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({ ...m, step: "merge_how", error: "" })),
                },
                {
                  label: teamOps.saving
                    ? t("users:merging")
                    : t("users:mergeConfirm"),
                  variant: "primary",
                  autoFocus: true,
                  disabled: teamOps.saving || !mergeTargetExisting,
                  onClick: async () => {
                    const target = mergeTargetExisting;
                    const others = mergeSources.filter((t) => t !== target);
                    if (!target || others.length === 0) {
                      showInfo(t("users:needMainTeam"));
                      return;
                    }
                    const ok = await confirmDialog({
                      title: t("users:confirm"),
                      message: t("users:mergeConfirm", {
                        count: mergeSources.length,
                        list: mergeSources.join(", "),
                        target,
                      }),
                      confirmText: t("users:ok"),
                    });
                    if (!ok) return;

                    setTeamOps((m) => ({ ...m, saving: true, error: "" }));
                    try {
                      await axios.post(
                        `${import.meta.env.VITE_API_BASE}/users/teams/merge`,
                        { sources: mergeSources, target },
                        { withCredentials: true }
                      );

                      const res = await axios.get(
                        `${import.meta.env.VITE_API_BASE}/users`,
                        { withCredentials: true }
                      );
                      const transformedUsers = res.data.map((user) => ({
                        ...user,
                        team: (user.team || "")
                          .trim()
                          .replace(/\s*>\s*/g, "/")
                          .replace(/\/+/g, "/")
                          .replace(/^\/|\/$/g, ""),
                        permissions: user.permissionsMap || {
                          full: false,
                          general: false,
                          regions: false,
                          content: false,
                          users: false,
                          mail: false,
                          delete: false,
                          database: false,
                        },
                      }));
                      setUsers(transformedUsers);

                      pruneCustomTeamsAfterMerge({
                        sources: mergeSources,
                        target: mergeTargetExisting,
                      });

                      showSuccess(t("users:merged"));
                      notifyUpdate("users");
                      notifyUpdate("teams");

                      setTeamOps({
                        open: false,
                        step: "choice",
                        saving: false,
                        error: "",
                      });
                      setMergeSources([]);
                      setMergeMode(null);
                      setMergeTargetExisting("");
                      setMergeTargetNew("");
                    } catch (err) {
                      setTeamOps((m) => ({
                        ...m,
                        saving: false,
                        error: String(
                          err?.response?.data || err?.message || err
                        ),
                      }));
                    }
                  },
                },
              ]
            : [
                // delete_pick
                {
                  label: t("users:back"),
                  variant: "secondary",
                  onClick: () =>
                    setTeamOps((m) => ({ ...m, step: "choice", error: "" })),
                },
                {
                  label: teamOps.saving
                    ? t("users:deleting")
                    : t("users:deleteConfirmBtn"),
                  variant: "danger",
                  autoFocus: true,
                  disabled: teamOps.saving || !deleteTeamName,
                  onClick: handleDeleteTeam,
                },
              ]
        }
      >
        {/* STEP CONTENT */}
        {teamOps.step === "choice" && (
          <div style={{ display: "grid", gap: 12 }}>
            <button
              className={styles.addUsers}
              onClick={() =>
                setTeamOps((m) => ({ ...m, step: "create_form", error: "" }))
              }
            >
              {t("users:wizardNewTeam")}
            </button>
            <button
              className={styles.addUsers}
              onClick={() =>
                setTeamOps((m) => ({
                  ...m,
                  step: "merge_pick_sources",
                  error: "",
                }))
              }
            >
              {t("users:wizardMergePick")}
            </button>
            <button
              className={styles.addUsers}
              onClick={() =>
                setTeamOps((m) => ({
                  ...m,
                  step: "delete_pick",
                  error: "",
                }))
              }
            >
              {t("users:wizardDelete")}
            </button>
          </div>
        )}

        {teamOps.step === "delete_pick" && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label
                style={{
                  fontWeight: 600,
                  display: "block",
                  marginBottom: 6,
                  textAlign: "center",
                }}
              >
                {t("users:deletePickTitle")}
              </label>
              <select
                value={deleteTeamName}
                onChange={(e) => setDeleteTeamName(normPath(e.target.value))}
                className={styles.roleSelect}
              >
                <option value="">{t("users:deletePickNone")}</option>
                {teams.map((tname) => (
                  <option key={tname} value={tname}>
                    {tname}
                  </option>
                ))}
              </select>

              {deleteTeamName && (
                <div style={{ fontSize: 12, opacity: 0.8, marginTop: 8 }}>
                  <div>
                    {t("users:deletePickTitle")}:{" "}
                    <strong>{deleteTeamName}</strong>
                  </div>
                  <div>
                    {t("users:deleteImpactDirect", {
                      count: deleteImpact.exact,
                    })}
                  </div>
                  <div>
                    {t("users:deleteImpactDesc", { count: deleteImpact.desc })}
                  </div>
                  <div style={{ marginTop: 6 }}>
                    {t("users:deleteImpactNote")}
                  </div>
                </div>
              )}
            </div>

            {teamOps.error && (
              <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
                {teamOps.error}
              </div>
            )}
          </div>
        )}

        {teamOps.step === "create_form" && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label
                style={{
                  fontWeight: 600,
                  display: "block",
                  textAlign: "center",
                }}
              >
                {t("users:filterTeamLabel")}
              </label>
              <select
                value={assignFilterTeam}
                onChange={(e) => {
                  setAssignFilterTeam(e.target.value);
                  setAssignSelectedUserIds([]);
                }}
                className={styles.roleSelect}
              >
                <option value="">{t("users:allTeamsOption")}</option>
                {teams.map((tname) => (
                  <option key={tname} value={tname}>
                    {tname}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                style={{
                  fontWeight: 600,
                  display: "block",
                  textAlign: "center",
                }}
              >
                {t("users:usersLabel")}
              </label>
              <div
                style={{
                  border: "1px solid rgba(0,0,0,0.1)",
                  borderRadius: 8,
                  padding: 8,
                  maxHeight: 260,
                  overflow: "auto",
                  display: "grid",
                  gap: 6,
                }}
              >
                {assignCandidates.map((u) => {
                  const checked = assignSelectedUserIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setAssignSelectedUserIds((prev) =>
                            e.target.checked
                              ? [...prev, u.id]
                              : prev.filter((id) => id !== u.id)
                          );
                        }}
                      />
                      <span>{u.username}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                style={{
                  fontWeight: 600,
                  display: "block",
                  textAlign: "center",
                }}
              >
                {t("users:newTeamNameLabel")}
              </label>
              <input
                type="text"
                placeholder={t("users:newTeamNamePh")}
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                className={styles.teamInput}
              />
              <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
                {t("users:newTeamNameHint")}
              </div>
            </div>

            {teamOps.error && (
              <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
                {teamOps.error}
              </div>
            )}
          </div>
        )}

        {teamOps.step === "merge_pick_sources" && (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label
                style={{
                  fontWeight: 600,
                  display: "block",
                  marginBottom: 6,
                  textAlign: "center",
                }}
              >
                {t("users:mergeSources")}
              </label>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                  gap: 8,
                  alignItems: "start",
                }}
              >
                {teams.map((tname) => {
                  const checked = mergeSources.includes(tname);
                  return (
                    <label
                      key={tname}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 8px",
                        border: "1px solid rgba(0,0,0,0.08)",
                        borderRadius: 8,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setMergeSources((prev) =>
                              prev.includes(tname) ? prev : [...prev, tname]
                            );
                          } else {
                            setMergeSources((prev) =>
                              prev.filter((x) => x !== tname)
                            );
                          }
                        }}
                      />
                      {tname}
                    </label>
                  );
                })}
              </div>
            </div>

            {teamOps.error && (
              <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
                {teamOps.error}
              </div>
            )}
          </div>
        )}

        {teamOps.step === "merge_how" && (
          <div style={{ display: "grid", gap: 12 }}>
            <button
              className={styles.addUsers}
              onClick={() => {
                setMergeMode("new");
                setTeamOps((m) => ({ ...m, step: "merge_target_new" }));
              }}
            >
              {t("users:mergeHowNew")}
            </button>
            <button
              className={styles.addUsers}
              onClick={() => {
                setMergeMode("existing");
                setMergeTargetExisting(mergeSources[0] || "");
                setTeamOps((m) => ({ ...m, step: "merge_target_existing" }));
              }}
            >
              {t("users:mergeHowExisting")}
            </button>
          </div>
        )}

        {teamOps.step === "merge_target_new" && (
          <div style={{ display: "grid", gap: 12 }}>
            <label style={{ fontWeight: 600, display: "block" }}>
              {t("users:newTargetName")}
            </label>
            <input
              type="text"
              placeholder={t("users:newTargetPh")}
              value={mergeTargetNew}
              onChange={(e) => setMergeTargetNew(e.target.value)}
              className={styles.teamInput}
            />
            <div style={{ fontSize: 12, opacity: 0.75 }}>
              {t("users:newTargetHint")}
            </div>
            {teamOps.error && (
              <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
                {teamOps.error}
              </div>
            )}
          </div>
        )}

        {teamOps.step === "merge_target_existing" && (
          <div style={{ display: "grid", gap: 12 }}>
            <label style={{ fontWeight: 600, display: "block" }}>
              {t("users:pickMainTeam")}
            </label>
            <div
              style={{
                border: "1px solid rgba(0,0,0,0.1)",
                borderRadius: 8,
                padding: 8,
                display: "grid",
                gap: 6,
              }}
            >
              {mergeSources.map((tname) => (
                <label
                  key={tname}
                  style={{ display: "flex", alignItems: "center", gap: 8 }}
                >
                  <input
                    type="radio"
                    name="mergeTarget"
                    checked={mergeTargetExisting === tname}
                    onChange={() => setMergeTargetExisting(tname)}
                  />
                  {tname}
                </label>
              ))}
            </div>
            <div style={{ fontSize: 12, opacity: 0.75 }}>
              {t("users:otherTeamsAttach")}
            </div>
            {teamOps.error && (
              <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
                {teamOps.error}
              </div>
            )}
          </div>
        )}
      </CenteredModal>

      {/* Parola sıfırlama */}
      <CenteredModal
        open={resetModal.open}
        title={t("users:resetPwdTitle", {
          username: resetModal.user?.username || "",
        })}
        onClose={closeResetModal}
        size="md"
        actions={[
          {
            label: t("users:cancel"),
            variant: "secondary",
            onClick: closeResetModal,
            disabled: resetModal.saving,
          },
          {
            label: resetModal.saving
              ? t("users:pwdSaving")
              : t("users:pwdSave"),
            variant: "primary",
            onClick: handlePasswordReset,
            autoFocus: true,
            disabled:
              resetModal.saving ||
              !resetModal.newPassword ||
              !resetModal.confirmPassword ||
              resetModal.newPassword !== resetModal.confirmPassword ||
              !PWD_RE.test(resetModal.newPassword),
          },
        ]}
      >
        <input
          type="password"
          placeholder={t("users:newPwd")}
          value={resetModal.newPassword}
          onChange={(e) =>
            setResetModal((prev) => ({ ...prev, newPassword: e.target.value }))
          }
        />
        <input
          type="password"
          placeholder={t("users:newPwdAgain")}
          value={resetModal.confirmPassword}
          onChange={(e) =>
            setResetModal((prev) => ({
              ...prev,
              confirmPassword: e.target.value,
            }))
          }
        />

        {resetModal.newPassword && !PWD_RE.test(resetModal.newPassword) && (
          <p className={styles.errorText}>{t("users:pwdPolicyHint")}</p>
        )}
        {resetModal.newPassword &&
          resetModal.confirmPassword &&
          resetModal.newPassword !== resetModal.confirmPassword && (
            <p className={styles.errorText}>{t("users:pwdMismatch")}</p>
          )}
        {resetModal.error && (
          <p className={styles.errorText}>{resetModal.error}</p>
        )}
      </CenteredModal>

      {/* Silme onayı */}
      <CenteredModal
        open={confirmDelete.open}
        title={t("users:deleteUserTitle")}
        onClose={() =>
          setConfirmDelete({ open: false, user: null, deleting: false })
        }
        size="sm"
        actions={[
          {
            label: t("users:cancel"),
            variant: "secondary",
            onClick: () =>
              setConfirmDelete({ open: false, user: null, deleting: false }),
            disabled: confirmDelete.deleting,
          },
          {
            label: confirmDelete.deleting
              ? t("users:deleting")
              : t("users:deleteConfirmBtn"),
            variant: "danger",
            onClick: performDelete,
            autoFocus: true,
            disabled: confirmDelete.deleting,
          },
        ]}
      >
        {t("users:deleteUserConfirm", {
          username: confirmDelete.user?.username || "",
        })}
      </CenteredModal>

      <CenteredModal
        open={bulkStatusModal.open}
        title={t("users:bulkStatusTitle")}
        onClose={() => setBulkStatusModal({ open: false })}
        size="sm"
        actions={[
          {
            label: t("users:dialogClose"),
            variant: "secondary",
            onClick: () => setBulkStatusModal({ open: false }),
          },
        ]}
      >
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ fontSize: 14, opacity: 0.8, textAlign: "center" }}>
            {t("users:bulkStatusHelp", { count: bulkSelected.size })}
          </div>

          {/* İsteğe bağlı küçük önizleme */}
          {!!bulkSelected.size && (
            <div
              style={{
                border: "1px solid rgba(0,0,0,0.1)",
                borderRadius: 8,
                padding: 8,
                maxHeight: 140,
                overflow: "auto",
                fontSize: 13,
              }}
            >
              {(bulkSelectedUsers || [])
                .slice(0, 8)
                .map((u) => u.username)
                .join(", ")}
              {bulkSelectedUsers.length > 8
                ? ` ${t("users:assignSuffix", {
                    count: bulkSelectedUsers.length - 8,
                  })}`
                : ""}
            </div>
          )}

          <div style={{ display: "grid", gap: 8 }}>
            <button
              className={`${styles.toggleBtn} ${styles.activeOption}`}
              onClick={() => {
                setBulkStatusModal({ open: false });
                handleBulkSetActive(true);
              }}
            >
              {t("users:bulkMakeActive")}
            </button>

            <button
              className={`${styles.toggleBtn} ${styles.passiveOption}`}
              onClick={() => {
                setBulkStatusModal({ open: false });
                handleBulkSetActive(false);
              }}
            >
              {t("users:bulkMakePassive")}
            </button>
          </div>
        </div>
      </CenteredModal>

      <CenteredModal
        open={customerPolicy.open}
        title={t("users:customerPolicyOps")}
        onClose={() =>
          setCustomerPolicy({
            open: false,
            userId: "",
            mode: "leader",
            note: "",
            filterTeam: "",
            saving: false,
            error: "",
          })
        }
        size="md"
        actions={[
          {
            label: t("users:cancel"),
            variant: "secondary",
            onClick: () =>
              setCustomerPolicy({
                open: false,
                userId: "",
                mode: "leader",
                note: "",
                filterTeam: "",
                saving: false,
                error: "",
              }),
            disabled: customerPolicy.saving,
          },
          {
            label: customerPolicy.saving
              ? t("users:policyResetting")
              : t("users:policyReset"),
            variant: "secondary",
            onClick: resetCustomerPolicy,
            disabled: customerPolicy.saving || !customerPolicy.userId,
          },
          {
            label: customerPolicy.saving
              ? t("users:policySaving")
              : t("users:policySave"),
            variant: "primary",
            autoFocus: true,
            onClick: saveCustomerPolicy,
            disabled: customerPolicy.saving || !customerPolicy.userId,
          },
        ]}
      >
        {/* Takım filtresi */}
        <div>
          <label
            style={{
              fontWeight: 600,
              display: "block",
              marginBottom: 6,
              textAlign: "center",
            }}
          >
            {t("users:teamFilter")}
          </label>
          <select
            value={customerPolicy.filterTeam}
            onChange={(e) =>
              setCustomerPolicy((m) => ({
                ...m,
                filterTeam: e.target.value,
                userId: "",
                error: "",
              }))
            }
            className={styles.roleSelect}
          >
            <option value="">{t("users:allTeamsOption")}</option>
            {teams.map((tname) => (
              <option
                key={tname}
                value={tname}
                title={`${tname} – ${teamUserCounts[tname] || 0} ${t(
                  "users.usersLabel"
                ).toLowerCase()}`}
              >
                {tname} ({teamUserCounts[tname] || 0})
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {/* Kullanıcı seçimi */}
          <div>
            <label
              style={{
                fontWeight: 600,
                display: "block",
                marginBottom: 6,
                textAlign: "center",
              }}
            >
              {t("users:pickUser")}
            </label>

            <select
              value={customerPolicy.userId}
              onChange={async (e) => {
                const chosen = e.target.value;
                let mode = "leader",
                  note = "";
                if (chosen) {
                  const fetched = await fetchCustomerPolicyFor(chosen);
                  mode = fetched.mode || "leader";
                  note = fetched.note || "";
                }
                setCustomerPolicy((m) => ({
                  ...m,
                  userId: chosen,
                  mode,
                  note,
                  error: "",
                }));
              }}
              className={styles.roleSelect}
            >
              <option value="">
                {t("users:userOptionAll").replace("(hepsi)", "Seçin")}
              </option>
              {policyUsersList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>

          {/* Root admin uyarısı */}
          {!!customerPolicy.userId &&
            (() => {
              const picked = users.find((x) => x.id === customerPolicy.userId);
              const isPickedRoot =
                picked &&
                picked.role === "admin" &&
                String(picked.id) === ROOT_UUID;
              return (
                isPickedRoot && (
                  <div style={{ color: "#e67e22" }}>{t("users:rootNote")}</div>
                )
              );
            })()}

          {/* Politika modu */}
          <div>
            <label
              style={{
                fontWeight: 600,
                display: "block",
                marginBottom: 6,
                textAlign: "center",
              }}
            >
              {t("users:policyModesTitle")}
            </label>
            <div
              style={{
                display: "grid",
                gap: 6,
                border: "1px solid rgba(0,0,0,0.1)",
                borderRadius: 8,
                padding: 8,
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  borderRadius: 0,
                  border: "1px solid #00000045",
                }}
              >
                <input
                  type="radio"
                  name="custPolicyMode"
                  value="leader"
                  checked={customerPolicy.mode === "leader"}
                  onChange={() =>
                    setCustomerPolicy((m) => ({ ...m, mode: "leader" }))
                  }
                  disabled={
                    !customerPolicy.userId ||
                    customerPolicy.saving ||
                    !canSetLeader
                  }
                />
                <strong
                  className={styles.lineTitle}
                  style={{ color: "red", borderBottom: "1px solid #3333334a" }}
                >
                  {t("users:defaultMark")}
                </strong>
                <strong className={styles.lineTitle}>
                  {t("users:leaderModeTitle")}
                </strong>{" "}
                <span style={{ textAlign: "center" }}>
                  {t("users:leaderModeDesc")}
                </span>
                <strong className={styles.lineTitle}>
                  {t("users:memberModeTitle")}
                </strong>{" "}
                <span style={{ textAlign: "center" }}>
                  {t("users:memberModeDesc")}
                </span>
                <br />
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 0,
                  border: "1px solid #00000045",
                }}
              >
                <input
                  type="radio"
                  name="custPolicyMode"
                  value="global"
                  checked={customerPolicy.mode === "global"}
                  onChange={() =>
                    setCustomerPolicy((m) => ({ ...m, mode: "global" }))
                  }
                  disabled={
                    !customerPolicy.userId ||
                    customerPolicy.saving ||
                    !canSetGlobal
                  }
                />
                <strong
                  className={styles.lineTitle}
                  style={{ color: "red", borderBottom: "1px solid #3333334a" }}
                >
                  {t("users:fullMark")}
                </strong>{" "}
                <span style={{ textAlign: "center" }}>
                  {t("users:fullWarn")}
                </span>
                <div
                  style={{
                    border: " 3px solid #df0d0d4d",
                    padding: "1rem",
                    borderRadius: "5px",
                    textAlign: "center",
                    background: "antiquewhite",
                  }}
                >
                  <strong
                    style={{
                      color: "red",
                      textAlign: "center",
                      flexBasis: "100%",
                      textDecoration: "underline",
                      fontWeight: 600,
                    }}
                  >
                    {t("users:important")}
                    <br />
                  </strong>{" "}
                  <span
                    className={styles.lineTitle}
                    style={{
                      color: "brown",
                      textDecoration: "underline",
                      fontWeight: 600,
                    }}
                  >
                    {t("users:fullWarn")}
                  </span>
                </div>
                <br />
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 0,
                  border: "1px solid rgba(0, 0, 0, 0.27)",
                }}
              >
                <input
                  type="radio"
                  name="custPolicyMode"
                  value="self"
                  checked={customerPolicy.mode === "self"}
                  onChange={() =>
                    setCustomerPolicy((m) => ({ ...m, mode: "self" }))
                  }
                  disabled={
                    !customerPolicy.userId ||
                    customerPolicy.saving ||
                    !canSetSelf
                  }
                />
                <strong
                  className={styles.lineTitle}
                  style={{
                    color: "red",
                    borderBottom: "1px solid rgba(51, 51, 51, 0.29)",
                  }}
                >
                  {t("users:limitedMark")}
                </strong>
                <span style={{ textAlign: "center" }}>
                  {t("users:limitedDesc")}
                </span>
                <br />
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 0,
                  border: "1px solid rgba(0, 0, 0, 0.27)",
                }}
              >
                <input
                  type="radio"
                  name="custPolicyMode"
                  value="none"
                  checked={customerPolicy.mode === "none"}
                  onChange={() =>
                    setCustomerPolicy((m) => ({ ...m, mode: "none" }))
                  }
                  disabled={
                    !customerPolicy.userId ||
                    customerPolicy.saving ||
                    !canSetNone
                  }
                />
                <strong
                  className={styles.lineTitle}
                  style={{
                    color: "red",
                    borderBottom: "1px solid rgba(51, 51, 51, 0.29)",
                  }}
                >
                  {t("users:noneMark")}
                </strong>
                <span style={{ textAlign: "center" }}>
                  {t("users:noneDesc")}
                </span>
                <br />
              </label>
            </div>
          </div>

          {/* Not (opsiyonel) */}
          {customerPolicy.error && (
            <div style={{ color: "#e74c3c", whiteSpace: "pre-wrap" }}>
              {customerPolicy.error}
            </div>
          )}
        </div>
      </CenteredModal>

      {/* Genel bilgi/hata/success diyaloğu */}
      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={closeDialog}
        size="sm"
        actions={dialog.actions}
      >
        {dialog.message}
      </CenteredModal>
    </div>
  );
}
