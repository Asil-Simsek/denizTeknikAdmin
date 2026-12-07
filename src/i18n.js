// src/i18n.js
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  tr: {
    common: {
      hello: "Merhaba",
      logout: "Çıkış",
    },
    header: {
      masked: {
        added: '"{{name}}" kaydı eklendi',
        updated: '"{{name}}" kaydı güncellendi',
        deleted: '"{{name}}" kaydı silindi',
        reassignedToYou: '"{{name}}" size atandı',
        reassignedFromYou: '"{{name}}" başka kullanıcıya devredildi',
        reassignedAdmin: '"{{name}}" {{from}} → {{to}} atandı',
        regionAdded: "Hizmet bölgesi eklendi: {{province}} / {{district}}",
        regionUpdatedEnabled:
          "Hizmet bölgesi aktif edildi: {{province}} / {{district}}",
        regionUpdatedDisabled:
          "Hizmet bölgesi hizmet dışı bırakıldı: {{province}} / {{district}}",
        regionDeleted: "Hizmet bölgesi silindi: {{province}} / {{district}}",
        settingsUpdated: "İletişim Ayarları Güncellendi",
        contentAdded: "İçerik eklendi: {{section}}",
        contentUpdated: "İçerik güncellendi: {{section}}",
        contentReverted: "İçerik geri alındı: {{section}}",
      },
      // mevcut olanlar
      approvals: "İzin Onayları",
      mailApprovalTitle: "Mail İzni Onayları",
      noPending: "Bekleyen talep yok.",
      calendar: "Takvim",
      notifications: "Bildirimler",
      clearAll: "Tümünü Sil",
      inboxEmpty: "Bildirim Kutusu Temiz.",
      loading: "Yükleniyor…",
      noReminders: "Görüntülenecek takip yok.",
      go: "Git",
      close: "Kapat",
      customerCalendar: "Müşteri Takvimi",

      // yeni eklenenler
      errorTitle: "Hata",
      infoTitle: "Bilgi",
      ok: "Tamam",
      cancel: "Vazgeç",
      confirm: "Onayla",

      notificationsFetchError: "Bildirimler alınırken bir sorun oluştu.",
      notifDeleteFailed: "❌ Bildirim silinemedi.",
      adminOnly: "Bu işlem sadece yöneticiler tarafından yapılabilir.",
      clearAllConfirmTitle: "Tüm bildirimler silinsin mi?",
      clearAllConfirmDesc:
        "Bu işlem tüm bildirimleri kalıcı olarak silecek. Devam etmek istiyor musunuz?",
      confirmYesDelete: "Evet, sil",
      someDeleteFailed: "❌ Bazı bildirimler silinemedi.",
      clearAllFailed: "❌ Bildirimler silinirken hata oluştu.",
      clearedAll: "Tüm bildirimler silindi.",

      createdAt: "Oluşturulma:",
      readAt: "Açılma:",
      timeLabel: "Zaman:",
      defaultNote: "Takip",
      notifDeleteAria: "Bildirimi sil",
      notifToggleAria: "Bildirimleri aç/kapat",
      remToggleAria: "Takip bildirimleri (takvim) aç/kapat",
      goToCustomerRowTitle: "Müşteri satırına git",
      closeThisReminderTitle: "Bu bildirimi kapat",

      // Approvals list item
      requestLabel: "Talep:",
      grantMailLabel: "Mail İzni Verme",
      approvalSentence:
        "{{requester}} kullanıcısı, {{target}} kullanıcısına mail izni atamak istiyor.",
      noteLabel: "Not:",
      approveBtn: "Onayla",
      rejectBtn: "Reddet",

      // Push / Background notifications
      pushMenuTitle: "Arka Plan Bildirimleri",
      pushMenuAria: "Arka plan bildirim seçenekleri",
      enableDeviceTitle: "Bu cihazı abonelik için etkinleştir",
      enableNotificationsForDevice: "Bu cihaza bildirim izni ver",
      enablingDevice: "Cihaz etkinleştiriliyor…",
      subscribeThisDevice: "Bu cihaza abone ol",
      subscribing: "Abonelik açılıyor…",
      subscribeSuccess: "Bu cihaz için push aboneliği aktif edildi.",
      subscribeAdminSuccess: "Arka plan bildirimleri aktif edildi.",
      subscribeFailed: "Abonelik açılamadı.",
      pushPrefUpdated: "Arka plan bildirim tercihi güncellendi.",
      pushFreqUpdated: "Arka plan bildirim sıklığı güncellendi.",
      prefSaveFailed: "Tercih kaydedilemedi.",
      pushOff: "Kapalı",
      pushAlways: "Sürekli",
      push1h: "1 saatte",

      // Reminders actions/results
      reminderCloseFailed: "Takip kapatılamadı.",
      reminderClosed: "Takip kapatıldı.",
      networkReminderCloseFailed: "Ağ hatası. Takip kapatılamadı.",
      reminderModalTitle: "Takvim Oluştur",
      reminderCreateFailed: "Takvim BE'ye yazılırken hata oluştu.",
      reminderCreated: "Takvim oluşturuldu.",
    },

    // ===== NEW: Visitors namespace =====
    visitors: {
      // Genel
      dbPanelTitle: "Veri Tabanı",
      usageSufficient: "Kullanım Alanı Yeterli",
      usageSomeLeft: "Daha Kullanım Var",
      usageConsiderCleanup:
        "Yakında Verileri Silip Yedeklemeyi Düşünebilirsiniz",
      usageBackupDelete: "Verileri Yedekleyip Silin",
      capacity: "Kapasite:",
      unit: "Birim:",
      save: "Kaydet",
      reset: "Sıfırla",
      compute: "Hesapla",
      totalUsage: "Toplam Kullanım :",
      lastUpdated: "· Son güncelleme :",
      errorTitle: "Hata",
      infoTitle: "Bilgi",
      successTitle: "İşlem Tamam",
      ok: "Tamam",
      cancel: "İptal",
      confirm: "Onayla",

      // DB hataları / mesajları
      dbCapacityReadErrorPrefix:
        "Kapasite bilgisi okunamadı (LocalStorage/JSON).\n\nDetay: {{detail}}",
      dbCapacityUpdated: "Veri tabanı kapasitesi güncellendi.",
      dbCapacityReset: "Kapasite varsayılana döndürüldü.",
      dbCalcTooltip: "DB kullanımını şimdi hesapla",

      // Toolbar ve başlık
      tableTitle: "Müşteri Tablosu",
      clearSelection: "Seçilenleri İptal Et",
      selectAll: "Hepsini Seç",
      assignSelected: "Seçilenleri Yeni Kullanıcıya Ata",
      bulkReminder: "Toplu Takvim",
      deleteSelected: "Seçilenleri Sil",
      sendBulkMail: "Seçilenlere Toplu Mail Gönder",
      newCustomerToggleOpen: "Yeni Müşteri Kaydı",
      newCustomerToggleClose: "Formu Gizle",

      // Yeni müşteri formu
      newCustomerTitle: "Yeni Müşteri Kayıt",
      namePlaceholder: "İsim (Bu alan zorunludur.)",
      phonePlaceholder: "Telefon (+90 XXX XXX XX XX)",
      emailPlaceholder: "E-posta",
      provinceSelect: "İl Seç",
      districtSelect: "İlçe Seç",
      typeSelect: "Tür Seç",
      modelSelect: "Model Seç",
      otherModelPlaceholder: "Model belirtin",
      messagePlaceholder: "Mesaj",
      notesPlaceholder: "Notlar (Müşteri veya ürünle ilgili)",
      saveToPreview: "Önizlemeye Kaydet",

      // Önizleme kutusu
      previewBoxTitle: "Kaydedilecek Bilgi:",
      colName: "İsim",
      colPhone: "Telefon",
      colEmail: "Email",
      colProvinceDistrict: "İl / İlçe",
      colType: "Tür",
      colModel: "Model",
      colMessage: "Mesaj",
      colNotes: "Notlar",
      submitAndPublish: "Veriyi Gönder ve Yayımla",
      cancelBtn: "İptal",

      // Toplu email formu
      bulkSubjectPlaceholder: "Konu",
      filesReady: "Dosyalarınız başarıyla yüklendi, gönderime hazır.",
      bulkBodyPlaceholder: "Mesajınızı buraya yazın...",
      bulkUploadTooLarge: "{{name}} 25MB'dan büyük, yüklenemedi.",
      bulkNoSelection: "Hiç müşteri seçilmedi.",
      bulkSendConfirmTitle: "Gönderim Onayı",
      bulkSendConfirmMsg:
        "Seçilen {{count}} kişiye toplu mail gönderilecek. \n Onaylıyor musunuz?",
      send: "Gönder",
      sent: "Mail Gönderildi!",
      sendFailed: "Gönderim başarısız.",
      sendFailedNetwork: "Gönderim başarısız (ağ hatası).",

      // Arama/filtre
      searchPlaceholder: "İsim veya telefon ile ara...",
      sortNewest: "Yeniden Eskiye",
      sortOldest: "Eskiden Yeniye",
      sortPriceAsc: "Fiyat Artan",
      sortPriceDesc: "Fiyat Azalan",
      sortNameAsc: "İsim (A-Z)",
      sortNameDesc: "İsim (Z-A)",
      sourceAll: "Tüm Kayıtlar",
      readFilterAll: "Okundu / Okunmadı",
      readOnly: "Yalnızca Okunanlar",
      unreadOnly: "Yalnızca Okunmayanlar",
      missingAll: "Eksik Bilgi (Tümü)",
      missingPhone: "Telefon Eksik ({{count}})",
      missingEmail: "Email Eksik ({{count}})",
      missingProvinceDistrict: "İl/İlçe Eksik ({{count}})",
      missingModel: "Model Eksik ({{count}})",
      missingPrice: "Fiyat Eksik ({{count}})",
      missingSold: "Satılmadı ({{count}})",

      // Tablo kolon başlıkları
      thSelect: "✔",
      thName: "İsim",
      thPhone: "Telefon",
      thEmail: "Email",
      thProvinceDistrict: "İl / İlçe",
      thModel: "Model",
      thPrice: "Fiyat",
      thSold: "Satış",
      thSource: "Kaynak",
      thActions: "İşlemler",
      thCreatedAt: "Eklenme",

      // Satır içi aksiyonlar
      edit: "Düzenle",
      deleting: "Siliniyor...",
      delete: "Sil",
      sold: "Satıldı",
      unsold: "Satılmadı",

      // Ayrıntı bloğu
      message: "Mesaj:",
      customerProductNote: "Müşteri & Ürün Notu:",
      notesInputPlaceholder: "Not girin...",
      queueLoading: "Kuyruk yükleniyor…",
      queueEmpty: "Bu müşteri için kuyrukta kayıt yok.",
      queueDeleteTooltip: "Bu kuyruğu sil",
      queueTitle: "Takvim kuyruğu (X ile silebilirsiniz)",

      // Edit form
      inputName: "İsim",
      inputPhone: "Tel(+90 XXX XXX XX XX)",
      inputEmail: "E-posta",
      selectProvince: "İl Seç",
      selectDistrict: "İlçe Seç",
      selectModel: "Model Seç",
      otherModelWrite: "Model yazınız",
      soldYes: "Satıldı",
      soldNo: "Satılmadı",
      saveBtn: "Kaydet",
      calendarBtn: "Takvim",
      revertBtn: "İptal",

      // E-posta tekli form
      newEmail: "Yeni Email Gönder",
      emailHistory: "Email Geçmişi",
      emailHistoryTooltip: "Bu müşterinin tüm Gmail konuşmalarını aç",
      singleSubjectPlaceholder: "Konu",
      singleBodyPlaceholder: "Mesajınızı buraya yazın...",
      emailNoAddress: "Bu kayıt için e-posta yok.",

      // Dialog metinleri / doğrulamalar
      pleaseSelectCustomer: "Önce müşteri seçin.",
      invalidEmail: "Geçerli bir e-posta girin (‘@’ içermeli).",
      nameRequired: "İsim alanı zorunludur.",
      confirmDeleteTitle: "Silme Onayı",
      confirmDeleteMsg: '"{{name}}" kişisi silinecek. \n Onaylıyor musunuz?',
      deletedSuccess: "{{name}} kişisi silindi",
      deleteFailed: "Silme işlemi başarısız.",
      bulkDeleteConfirmTitle: "Toplu Silme Onayı",
      bulkDeleteConfirmMsg:
        "Seçtiğiniz {{count}} kişi silinecek. \n Onaylıyor musunuz?",
      bulkDeleteSomeFailed: "Silme işlemi kısmen/başarısız.",
      assignTitle: "Seçilenleri Yeni Kullanıcıya Ata",
      chooseUser: "Kullanıcı seçin",
      continue: "Devam Et",
      assignSelectUserError: "Lütfen atayacağınız kullanıcıyı seçin.",
      assignConfirmTitle: "Atama Onayı",
      assignConfirmMsg:
        'Seçili {{count}} müşteri "{{displayName}}" kullanıcısına atanacak. Onaylıyor musunuz?',
      assignedSuccess:
        'Seçilen müşteriler "{{displayName}}" kullanıcısına atandı.',
      assignedFailed: "Atama işlemi kısmen/başarısız.",
      assignFailed: "Atama işlemi başarısız.",

      // Güncelleme/Kaydetme
      updateConfirmTitle: "Kaydetme Onayı",
      updateConfirmMsg:
        '"{{name}}" için değişiklikler kaydedilecek. \n Onaylıyor musunuz?',
      updatedSuccess: "{{name}} kişisi Güncellendi",
      updatedFail: "{{name}} kişisi Güncellenemedi",

      // Kayıt ekleme
      submitFail: "{{name}} kişisi Müşteri Tablosuna Kayıt Edilemedi",
      submitSuccess: "{{name}} kişisi Müşteri Tablosuna Kaydedildi",

      // Mail gönderimleri (tekli)
      singleSendConfirmTitle: "Gönderim Onayı",
      singleSendConfirmMsg:
        '"{{name}}" ({{email}}) kişisine mail gönderilecek. \n Onaylıyor musunuz?',
      mailSent: "Mail Gönderildi!",

      // Etiketler / küçük yardımcılar
      assignUserPlaceholder: "— Kullanıcı seç —",
      go: "Git",
      // Kaynak çözümlemede 'form' için görünen ad
      sourceForm: "form",
      bulkDeletingTitle: "İşlem sürüyor",
      bulkDeletingMessage:
        "Müşteriler siliniyor. Lütfen bu sayfayı kapatmayın.",
      confirmYesDelete: "Evet, Sil",
    },
    sidebar: {
      ariaOpenMenu: "Menüyü Aç",
      ariaCloseMenu: "Menüyü Kapat",
      menuTooltip: "Menü",
      brand: "Kontrol Paneli",
      itemVisitors: "Müşteri Tablosu",
      itemSettings: "Ayarlar",
      logout: "Çıkış Yap",
    },
    users: {
      unassigned: "—Takımsız—",
      noAccess: "Bu sayfaya erişim yetkiniz bulunmuyor.",
      info: "Bilgi",
      error: "Hata",
      done: "İşlem Tamam",
      ok: "Tamam",
      cancel: "İptal",
      confirm: "Onayla",
      warning: "Uyarı",
      and: "ve",

      teamOps: "Takım İşlemleri",
      customerPolicyOps: "Müşteri Tablosu İşlemleri",
      newUserToggleShow: "Yeni Kullanıcı Ekle",
      newUserToggleHide: "Formu Gizle",

      bulkStatusTitle: "Toplu Hesap Durumu",
      bulkStatusOpenBtn: "Toplu Hesap Durumu ({count})",
      bulkStatusHelp: "Seçili {{count}} kullanıcı için işlem seçiniz.",
      bulkMakeActive: "Seçilenleri Aktif Yap",
      bulkMakePassive: "Seçilenleri Pasif Yap",

      searchPlaceholder: "Kullanıcı veya takım adına göre ara...",
      allTeamsOption: "Tüm Takımlar",
      userOptionAll: "Kullanıcı (hepsi)",

      thPick: "✔",
      thUsername: "Kullanıcı Adı",
      thRole: "Rol",
      thStatus: "Durum",
      thTeam: "Takım",
      thPerms: "Yetkiler",
      thActions: "İşlemler",

      statusActive: "Aktif",
      statusPassive: "Pasif",
      accountStatus: "Hesap Durumu",
      setActive: "Aktif",
      setPassive: "Pasif",
      accountStatusText: "Hesap Durumu: {{status}}",

      managePerms: "İzinleri Yönet",
      updatePerms: "Yetkileri Güncelle",
      updating: "Kaydediliyor...",
      update: "Kaydet",
      revert: "İptal",
      permTam: "Tam Yetki",
      permGeneral: "İletişim Ayarları",
      permRegions: "Hizmet Bölgeleri",
      permContent: "İçerik Yönetimi",
      permUsers: "Hesap Yönetimi",
      permMail: "Mail Gönderme",
      permDelete: "Silme İşlemleri",
      permDatabase: "Veri Tabanı",
      showPerms: "Yetkileri göster",
      hidePerms: "Yetkileri gizle",
      onlyRootCanChangeUsers: "Sadece root admin değiştirebilir",
      usersPermLocked: "Takım lideri olmayanlarda her zaman kapalıdır",

      manageRole: "Rolü Yönet",
      updateRole: "Rolü Güncelle",
      roleAdmin: "Yönetici",
      roleAgent: "Temsilci",
      roleOther: "Diğer",
      roleOtherPlaceholder: "Rolü yazınız",

      teamSection: "Takım",
      manageTeam: "Takımı Yönet",
      leader: "Lider",

      securityOps: "Güvenlik İşlemleri",
      resetPassword: "Parolayı Sıfırla",
      deleteUserBtn: "Kullanıcıyı Sil",

      noUsersHere: "Bu seviyede kullanıcı yok.",
      pathTitle: "{{path}}",

      createUserTitle: "Yeni Kullanıcı Oluştur",
      usernamePh: "*Kullanıcı adı",
      pwdPh: "Parola",
      pwd2Ph: "Parola Tekrar",
      showPwd: "Parolayı göster",
      hidePwd: "Parolayı gizle",
      showPwd2: "Parolayı göster",
      hidePwd2: "Parolayı gizle",
      roleSelect: "Rol Seçin",
      otherRoleInput: "Rolü yazınız",
      pickTeamForThisUser: "Bu kullanıcı için Takım Seç",
      selectedTeam: "Seçili takım:",
      optionalPickTeam: "(Opsiyonel) Takım atamak için butona tıklayın.",
      addUser: "Ekle",
      adding: "Ekleniyor...",
      usernameAlreadyExists: "Bu kullanıcı adı zaten kullanılıyor.",
      passwordPolicy:
        "Parola en az 8 karakter olmalı; 1 büyük harf, 1 sayı ve 1 özel karakter içermeli.",
      passwordsMismatch: "Parolalar eşleşmiyor ❌",
      usernameMissing: "Lütfen kullanıcı adını giriniz.",
      passwordMissing: "Lütfen parolayı giriniz.",
      roleMissing: "“{{username}}” kullanıcısı için Rol seçmediniz.",
      confirmCreateTitle: "Onay",
      confirmCreateMsg:
        "“{{username}}” kullanıcısı oluşturulacak. Onaylıyor musunuz?",
      createdUser: "Kullanıcı Oluşturuldu",

      permsNoChange:
        "“{{username}}” kullanıcısının yetkilerinde değişiklik yok.",
      permsChangedConfirmTitle: "Onay",
      permsChangedConfirmMsg:
        "“{{username}}” kullanıcısının yetkileri değişecek.\nDeğişenler: {{changes}}\nOnaylıyor musunuz?",
      permsSaved: "Yetkiler Güncellendi",
      permsSaveFailed: "Yetkiler güncellenemedi ❌",
      leaderMailInfo:
        "Site Sahibi Onayladıktan sonra Mail İzin ataması tamamlanacaktır.",

      roleAlreadySame: "“{{username}}” kullanıcısının rolü zaten “{{role}}”.",
      roleChangeConfirm:
        "“{{username}}” kullanıcısının rolü “{{oldRole}}” → “{{newRole}}” değişecek. Onaylıyor musunuz?",
      roleSaved: "Rol Güncellendi",
      roleSaveFailed: "Rol güncelleme başarısız ❌",

      statusAlready: "“{{username}}” zaten {{status}}.",
      statusChangeConfirm:
        "“{{username}}” kullanıcısının durumu {{status}} yapılacak. Onaylıyor musunuz?",
      statusSaved: "Hesap Aktif Durumu Değiştirildi ",
      statusSaveFailed: "Durum güncellenemedi ❌",

      teamModalTitle: "{{username}} – Takım Ayarları",
      teamName: "Takım Adı",
      teamNone: "—Takımsız—",
      isLeader: "Bu kullanıcı Takım Lideri",
      teamNote:
        "Not: Bir takımda birden fazla lider olabilir. İstediğiniz kullanıcılar için “Lider” işaretini etkinleştirebilirsiniz.",
      teamSaveFailed: "Takım ayarları güncellenemedi",
      teamSaved: "Takım ayarları güncellendi",

      newUserTeamTitle: "Takım Ayarları – Yeni Kullanıcı",
      notSelected: "—Seçili değil—",
      makeLeader: "Bu kullanıcıyı Takım Lideri Yap",

      wizardTitleMain: "Takım İşlemleri",
      wizardNewTeam: "Yeni Takım Oluştur",
      wizardMergePick: "Takımları Birleştir ",
      wizardMergeHow: "Takımları Nasıl Birleştirmek İstersiniz?",
      wizardMergeTargetNew: "Yeni Takım Oluştur ve Birleştir",
      wizardMergeTargetExisting: "Var Olan Takıma Ata",
      wizardDelete: "Takımı Sil",

      deletePickTitle: "Silinecek Takım",
      deletePickNone: "— Takım Seçin —",
      deleteImpactDirect: "Doğrudan bu takımda: {{count}} kullanıcı",
      deleteImpactDesc: "Alt dallarda: {{count}} kullanıcı",
      deleteImpactNote:
        "Bu işlem geri alınamaz. Alt dallar korunur; yollar kısaltılır.",
      deleteConfirmTitle: "Takımı Sil",
      deleteConfirmBtn: "Evet, Sil",
      deletePickInfo: "Lütfen silmek için bir takım seçiniz.",
      teamDeleted: "Takım silindi. Alt hiyerarşi korundu.",

      filterTeamLabel: "Takım Filtresi",
      usersLabel: "Kullanıcılar",
      newTeamNameLabel: "Yeni Takım Adı",
      newTeamNamePh: "Yeni takım adı (örn: Ege Bölgesi)",
      newTeamNameHint:
        "İpucu: Bu ad altında seçilen kullanıcılar yer alacaktır.",
      createNoUsersConfirm:
        "Hiç kullanıcı seçilmedi. Takım yine de oluşturulsun mu?",
      assignDone: "“{{team}}” takımı oluşturuldu{{suffix}}",
      assignSuffix: " ve {{count}} kullanıcı atandı.",
      createAndAssign: "Oluştur ve Ata",
      creatingAssigning: "Atanıyor...",

      mergeSources: "Kaynak Takımlar",
      next: "İleri",
      back: "Geri",
      pickAtLeastOne: "Lütfen en az bir kaynak takım seçiniz.",
      mergeHowNew: "Yeni takım oluştur ve birleştir",
      mergeHowExisting: "Var olan takıma ata",
      newTargetName: "Yeni Hedef Takım Adı",
      newTargetPh: "Yeni hedef takım adı",
      newTargetHint: "Seçili takımlar bu adın altında birleşecek.",
      mergeConfirm:
        "Seçilen {{count}} takım ({{list}}) “{{target}}” altında birleştirilecek.\nOnaylıyor musunuz?",
      merging: "Birleştiriliyor...",
      merged: "Takımlar birleştirildi (DB güncellendi).",

      pickMainTeam: "Ana Takımı Seçin",
      otherTeamsAttach:
        "Diğer seçili takımlar bu ana takımın altına bağlanacaktır.",
      needMainTeam:
        "Lütfen ana takım olarak bir seçim yapınız (diğer seçilenler onun altına bağlanır).",

      localCleanupError: "Yerel liste temizleme hatası",

      policyTitle: "Müşteri Tablosu İşlemleri",
      teamFilter: "Takım",
      pickUser: "Kullanıcı",
      rootNote:
        "Root admin zaten tüm tabloyu görür ve atama yapar; politika değiştirilemez.",
      policyModesTitle: "Müşteri Tablosu Yetkileri",
      defaultMark: "Varsayılan",
      fullMark: "Full Yetki",
      limitedMark: "Kısıtlı Yetki",
      noneMark: "Yetkisiz",
      leaderModeTitle: "Takım liderleri:",
      memberModeTitle: "Takım üyeleri:",
      leaderModeDesc:
        "Kendi takımlarının ve dahil oldukları alt takımların müşterilerini görüp takım içinde başka bir kullanıcıya atayabilir;",
      memberModeDesc:
        "Sadece kendine atanmış olan müşterileri görür ve atama yapamaz.",
      important: "Önemli",
      fullWarn: "Sadece güvendiğiniz takım liderlerine bu izini veriniz",
      limitedDesc:
        "Tüm liderler ve kullanıcılar sadece kendi müşterilerini görür atama yetkisi yoktur.",
      noneDesc:
        "Seçilen kullanıcı müşteri tablosundaki hiçbir müşteriyi göremez ve atayamaz.",
      policyReset: "Sıfırla",
      policySave: "Kaydet",
      policySaving: "Kaydediliyor...",
      policyResetting: "Sıfırlanıyor...",
      policyPickUserError: "Lütfen bir kullanıcı seçiniz.",
      policyRootBlocked:
        "Root admin zaten tüm tabloyu görür ve atama yapar; politika değiştirilemez.",
      policySaved: "Müşteri tablosu politikası kaydedildi.",
      policyResetDone: "Politika sıfırlandı (varsayılan davranışa dönüldü).",
      policySaveFail: "Kaydedilemedi",
      policyResetFail: "Sıfırlanamadı",

      deleteUserTitle: "Kullanıcıyı Sil",
      deleteUserConfirm:
        "“{{username}}” kullanıcısını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.",
      deleting: "Siliniyor...",
      deleted: "Kullanıcı silindi ✅",
      deleteFailed: "Silme işlemi başarısız ❌",

      resetPwdTitle: "{{username}} için Parola Sıfırla",
      newPwd: "Yeni Parola",
      newPwdAgain: "Yeni Parola (Tekrar)",
      pwdPolicyHint:
        "Parola en az 8 karakter olmalı. 1 büyük harf, 1 sayı ve 1 özel karakter içermeli.",
      pwdMismatch: "Parolalar eşleşmiyor.",
      pwdSave: "Kaydet",
      pwdSaving: "Kaydediliyor...",
      pwdSaved: "Parola güncellendi ✅",
      pwdSaveFail: "Parola güncellenemedi ❌",

      dialogOK: "Tamam",
      dialogClose: "Kapat",

      usersFetchFail: "Kullanıcılar çekilemedi ❌",
      assignPickUser: "Lütfen atayacağınız kullanıcıyı seçin.",
    }, // tr
    content: {
      // Bölüm adları
      sections: {
        product: "Ürün",
        assembly: "Montaj",
        commitment: "Taahhüt",
        viessmann: "Viessmann",
        baymak: "Baymak",
        airfel: "Airfel",
        otherBrands: "Diğer Markalar",
        about: "Hakkımızda",
        announcements: "Anonslar",
      },

      // Genel
      infoTitle: "Bilgi",
      successTitle: "İşlem tamam",
      errorTitle: "Hata",
      confirmTitle: "Onay",
      ok: "Tamam",
      cancel: "İptal",
      confirm: "Onayla",

      // Butonlar
      addTitleBtn: "+ Başlık Ekle",
      addPairBtn: "Başlık & İçerik Ekle",
      updateBtn: "Güncelle",
      revertBtn: "Geri Al",
      publishBtn: "Yayınla",

      // Tooltipler
      tooltips: {
        open: "Aç",
        close: "Kapat",
        addTitle: "Başlık Ekle",
        addPair: "Başlık & İçerik Ekle",
        removeTitle: "Başlığı sil",
        removePair: "Çifti sil",
      },

      // Etiketler
      labels: {
        title: "Başlık",
        contentTitle: "İçerik Başlık",
        titleN: "Başlık #{{n}}",
        bodyN: "İçerik #{{n}}",
      },

      // Önceki versiyon
      previousVersion: "Önceki Versiyon",
      prev: {
        titleN: "Başlık {{n}}:",
        bodyN: "İçerik {{n}}:",
      },

      // Mesajlar
      messages: {
        updated: '"{{section}}" güncellendi',
        reverted: '"{{section}}" eski versiyona döndü',
        published: "İçerik Yayınlandı",
        notPublished: "İçerik Yayınlanmadı",
      },

      // Hata metinleri
      errors: {
        generic: "Hata: {{msg}}",
        updateFailed: "Güncelleme başarısız",
        revertFailed: "Geri alma başarısız",
        saveFailed: "Kayıt başarısız",
      },

      // Onay diyalogları
      confirmBlocks: {
        publish: {
          title: "Yayınla – Onay",
          message:
            "Tüm bölmeler Yayınlanacak ve mevcut versiyonlar 'geçmiş' olarak saklanacaktır.\nDevam etmek istiyor musunuz?",
          confirm: "Evet, Yayınla",
        },
        update: {
          title: "Güncelle – Onay",
          message:
            "{{section}} bölmesine {{count}} satır içerik/başlık güncellenecektir.\nGüncel versiyon kayıt altında tutulacaktır.",
          confirm: "Evet, Güncelle",
        },
        revert: {
          title: "Geri Al – Onay",
          message:
            "{{section}} bölmesi Eski Haline dönecektir.\nGüncel versiyon eskiye kaydedilecektir.",
          confirm: "Evet, Geri Al",
        },
        add: {
          title: "Ekle – Onay",
          messageTitle: "{{section}} bölümüne yeni bir başlık eklenecek.",
          messagePair:
            "{{section}} bölümüne yeni Başlık & İçerik çifti eklenecek.",
          confirm: "Evet, Ekle",
        },
        remove: {
          title: "Sil – Onay",
          message: "{{section}} bölümünde {{kind}} #{{n}} silinecek.",
          confirm: "Evet, Sil",
        },
      },
    }, // tr
    disabledRegions: {
      // Titles & buttons
      infoTitle: "Bilgi",
      successTitle: "İşlem Tamam",
      errorTitle: "Hata",
      confirmTitle: "Onay",
      ok: "Tamam",
      cancel: "İptal",
      confirm: "Onayla",

      buttons: {
        add: "Ekle",
        adding: "Ekleniyor...",
        delete: "Sil",
      },

      placeholders: {
        searchProvince: "İl ara...",
        searchDistrict: "İlçe ara...",
      },

      filters: {
        all: "Tümü",
        enabledOnly: "Yalnızca Aktif",
        disabledOnly: "Yalnızca Hizmet Dışı",
      },

      labels: {
        enabled: "Aktif",
        disabled: "Hizmet Dışı",
        registered: "kayıtlı",
        alreadyExists: "Bu ilçe zaten ekli",
        selectDistrictPlaceholder: "-- İlçe Seçin --",
      },

      table: {
        province: "İl",
        district: "İlçe",
        status: "Durum",
        empty: "Kayıt bulunamadı.",
      },

      tooltips: {
        filterStatus: "Duruma göre filtrele",
        selectProvince: "İl seçin",
        selectDistrict: "İlçe seçin",
        setEnabled: "Aktif yap",
        setDisabled: "Hizmet Dışı yap",
        delete: "Kaydı sil",
      },

      messages: {
        added: "Yeni Bölge Eklendi",
        notAdded: "Yeni Bölge Eklenemedi",
        deleted: "Bölge Silindi",
        notDeleted: "Bölge Silinemedi",
        statusUpdated: "Hizmet Durumu Güncellendi",
        statusNotUpdated: "Hizmet Durumu Güncellenemedi",
        selectDistrict: "Lütfen ilçe seçin.",
        alreadyState: "{{province}} / {{district}} zaten {{state}}",
      },

      confirmBlocks: {
        add: {
          message:
            "{{province}} / {{district}} İl ve İlçesi eklenecek. Onaylıyor musunuz?",
          confirm: "Evet, Ekle",
        },
        delete: {
          message: "{{province}} / {{district}} silinecek. Onaylıyor musunuz?",
          confirm: "Evet, Sil",
        },
        toggle: {
          message:
            "{{province}} / {{district}} hizmet durumu {{state}} yapılacak. Onaylıyor musunuz?",
          confirm: "Evet, Güncelle",
        },
      },
    }, // tr
    exportData: {
      titles: {
        info: "Bilgi",
        success: "İşlem Tamam",
        error: "Hata",
        confirm: "Onay",
        adminAuth: "Admin Doğrulama",
        deleteAndDownload: "İşlem Onayı – Silerek İndir",
      },
      headings: { downloadData: "Verileri İndir" },
      buttons: {
        ok: "Tamam",
        cancel: "İptal",
        confirm: "Onayla",
        submit: "Onayla ve Gönder",
        send: "Gönder",
        sending: "Gönderiliyor...",
        generatePassword: "Parola Üret",
        downloadData: "Verileri İndir",
        clearAndDownload: "Verileri Temizle ve İndir",
        downloadAndDelete: "Evet, İndir ve Sil",
        confirmAndSend: "Onayla ve Gönder",
        abort: "Vazgeç",
        copy: "Kopyala",
      },
      placeholders: {
        adminPassword: "Admin şifresini giriniz",
      },
      tooltips: {
        toggleSection: "Bölümü aç/kapat",
      },
      labels: {
        zipPassword: "ZIP Parolası",
        passwordHidden: "(gizli tutuluyor, sadece kopyalanabilir)",
        passwordExpires: "⚠️ Bu parola 5 dakika içinde geçersiz olacaktır.",
      },
      customerOptions: {
        all: "Tümünü indir",
        half: "Yarısını indir",
        quarter: "Çeyreğini indir",
      },
      moduleLabels: {
        content: "İçerik Yönetimi",
        users: "Kullanıcı Hesap Yönetimi",
        customerChanges: "Müşteri Tablo Değişiklikleri",
        contact: "İletişim Ayarları",
        regions: "Hizmet Bölgeleri",
        customerTable: "Müşteri Tablosu",
      },
      messages: {
        passwordGenerated: "Parola Üretildi. Lütfen Kopyalayın",
        passwordNotGenerated: "Parola Üretilemedi",
        passwordCopied: "Parola panoya kopyalandı",
        passwordCopyFailed: "Parola kopyalanamadı",
        generatePasswordFirst: "Önce parola üretmelisiniz",
        copyPasswordFirst: "Önce parolayı kopyalayın",
        selectAtLeastOne: "Lütfen en az 1 seçim yapın",
        selectAtLeastOneNice: "Lütfen En Az 1 Dosya Seçiniz",
        enterAdminPassword: "Lütfen admin şifresini giriniz",
        zipSent: "Şifreli ZIP admin Gmail adresine gönderildi",
        sendFailed: "Gönderilemedi ❌",
      },
      confirmSummaries: {
        shared: {
          reminders:
            "Lütfen ZIP parolasını güvenli bir yerde saklayın ve dosyayı uygun bir dizine çıkarın.",
          continue: "Devam etmek istiyor musunuz?",
        },
        customer: {
          title: "Seçim: Müşteri Tablosu",
          body1:
            "Bu işlem onaylandığında ilgili müşteri kayıtları şifreli ZIP dosyası olarak hazırlanacak ve SİSTEMDEN SİLİNECEKTİR.",
        },
        monthly: {
          header:
            "Aşağıdaki veriler şifreli ZIP dosyasına eklenecek ve işlem onayı sonrası SİSTEMDEN SİLİNECEKTİR:",
          none: "- Seçilmiş veri bulunamadı (ay/modül eşleşmedi)",
        },
      },
    },
    generalSettings: {
      // Başlıklar
      titles: {
        info: "Bilgi",
        success: "İşlem Tamam",
        error: "Hata",
        warn: "Uyarı",
        confirm: "Onay",
      },

      // Butonlar
      buttons: {
        ok: "Tamam",
        cancel: "İptal",
        confirm: "Onayla",
        save: "Kaydet",
        saving: "Kaydediliyor...",
      },

      // Form etiketleri
      labels: {
        address: "Adres",
        phoneRaw: "Telefon (raw)",
        email: "E-mail",
        taxNo: "Vergi No",
        mersisNo: "Mersis No",
      },

      // Durum/yardımcı
      status: {
        loading: "Yükleniyor...",
      },

      // Mesajlar
      messages: {
        fetchFail: "İletişim Bilgileri Yüklenemedi",
        fillAll: "Tüm alanları doldurmalısınız!",
        invalidEmail: 'Geçerli bir e-posta giriniz ("@" zorunlu).',
        invalidPhone:
          "Telefon numarası 10 haneli olmalı (örn: +90 5xx xxx xx xx).",
        noChanges: "Herhangi bir değişiklik yapmadınız.",
        // Onay diyalogu
        confirmSaveTitle: "Onay",
        confirmSaveBtn: "Evet, Kaydet",
        // İsterseniz alan listesini string birleştirip buraya koyabilirsiniz:
        // t("generalSettings.messages.confirmSaveMsg", { fields: "...", scope: "alanında/alanlarında" })
        confirmSaveMsg:
          "{{fields}} {{scope}} değişiklik yapılacak. Onaylıyor musunuz?",
        scopeSingular: "alanında",
        scopePlural: "alanlarında",

        // Kayıt sonuçları
        updateSuccess: "İletişim Bilgileri Güncellendi",
        updateFail: "İletişim Bilgileri Güncellenemedi",
      },
    },
    userVisitInfo: {
      titles: {
        list: "Kullanıcı Ziyaret Listesi",
      },
      empty: "Henüz kayıt yok.",
      headers: {
        user: "Kullanıcı",
        ip: "IP",
        device: "Cihaz",
        location: "Konum",
        lastOnline: "Son Online",
        lastOffline: "Son Offline",
        status: "Durum",
      },
      status: {
        online: "Çevrimiçi",
        offline: "Çevrimdışı",
      },
    },
    login: {
      title: "Deniz Teknik Yönetici Girişi",
      labels: {
        username: "Kullanıcı Adı",
        password: "Parola",
        rememberMe: "Beni 30 gün hatırla",
      },
      buttons: {
        login: "Giriş Yap",
        verify: "Doğrula",
      },
      recaptcha: {
        required: "Lütfen reCAPTCHA doğrulamasını tamamlayın.",
      },
      messages: {
        gpsRequired: "Konum izni verilmedi (GPS gerekli).",
        codeSent: "Gmail adresinize doğrulama kodu gönderildi.",
        codePlaceholder: "6 haneli kod",
        invalidCredentials: "Hatalı kullanıcı adı veya parola.",
        serverUnreachable: "Sunucuya ulaşılamıyor.",
        invalidOrExpiredCode: "Kod geçersiz veya süresi dolmuş.",
        verificationFailed: "Doğrulama başarısız.",
      },
      links: {
        forgotPassword: "Şifremi unuttum",
        changeUsername: "Kullanıcı Adını Değiştir",
        changeSecurityQuestion: "Güvenlik Sorusunu Değiştir",
      },
    },
    securityReset: {
      title: "Güvenlik Sorusunu Değiştir",
      labels: {
        email: "E-posta",
        code: "Kod",
        securityQuestion: "Güvenlik Sorusu",
        newQuestion: "Yeni Soru",
        newAnswer: "Yeni Cevap",
        newAnswerAgain: "Yeni Cevap (Tekrar)",
      },
      buttons: {
        sendCode: "Kod Gönder",
        verify: "Doğrula",
        save: "Kaydet",
      },
      messages: {
        emailInvalid: "E-posta hatalı.",
        serverUnreachable: "Sunucuya ulaşılamadı.",
        verifyFailed: "Doğrulama başarısız.",
        serverError: "Sunucu hatası.",
        updated: "Güvenlik sorusu güncellendi ✅",
        updateFailed: "Güncellenemedi.",
      },
    },
    passwordReset: {
      title: "Şifre Sıfırlama",
      labels: {
        username: "Kullanıcı Adı",
        email: "E-posta",
        code: "Kod",
        securityQuestion: "Güvenlik Sorusu",
        newPassword: "Yeni Parola",
      },
      buttons: {
        sendCode: "Kod Gönder",
        verify: "Doğrula",
        changePassword: "Parolayı Değiştir",
      },
      messages: {
        userOrEmailInvalid: "Kullanıcı adı veya e-posta hatalı.",
        serverUnreachable: "Sunucuya ulaşılamadı.",
        verifyFailed: "Doğrulama başarısız.",
        serverError: "Sunucu hatası.",
        resetFailed: "Şifre sıfırlanamadı.",
      },
    },
    settingsPage: {
      status: { loading: "Yükleniyor..." },
      headings: {
        general: "İletişim Ayarları",
        regions: "Hizmet Bölgeleri",
        content: "İçerik Yönetimi",
        users: "Kullanıcı Hesap Yönetimi",
        visits: "Kullanıcı Ziyaret Bilgileri",
        export: "Verileri İndir",
      },
    },
    reminder: {
      titles: { createCalendar: "Takvim Oluştur" },
      buttons: { cancel: "İptal", create: "Oluştur", saving: "Kaydediliyor…" },
      labels: {
        datetime24h: "Tarih & Saat (24s)",
        noteOptional: "Not (opsiyonel)",
        defaultNote: "Takip",
      },
      placeholders: { note: "Takip notunuzu yazın…" },
    },
    reminderQueue: {
      titles: { createQueue: "Takvim Kuyruğu Oluştur" },
      buttons: { cancel: "İptal", create: "Oluştur", saving: "Kaydediliyor…" },
      labels: {
        datetime24h: "Tarih & Saat (24s)",
        noteOptional: "Not (opsiyonel)",
        defaultNote: "Takip",
      },
      placeholders: { note: "Takip notunuzu yazın…" },
    },
  },

  en: {
    common: {
      hello: "Hello",
      logout: "Log out",
    },
    header: {
      masked: {
        added: '"{{name}}" was added',
        updated: '"{{name}}" was updated',
        deleted: '"{{name}}" was deleted',
        reassignedToYou: '"{{name}}" was assigned to you',
        reassignedFromYou: '"{{name}}" was reassigned from you',
        reassignedAdmin: '"{{name}}" reassigned {{from}} → {{to}}',
        regionAdded: "Service region added: {{province}} / {{district}}",
        regionUpdatedEnabled:
          "Service region enabled: {{province}} / {{district}}",
        regionUpdatedDisabled:
          "Service region disabled: {{province}} / {{district}}",
        regionDeleted: "Service region deleted: {{province}} / {{district}}",
        settingsUpdated: "Communication Settings Updated",
        contentAdded: "Content added: {{section}}",
        contentUpdated: "Content updated: {{section}}",
        contentReverted: "Content reverted: {{section}}",
      },
      approvals: "Approval Requests",
      mailApprovalTitle: "Mail Permission Approvals",
      noPending: "No pending requests.",
      calendar: "Calendar",
      notifications: "Notifications",
      clearAll: "Clear All",
      inboxEmpty: "Notification inbox is clean.",
      loading: "Loading…",
      noReminders: "No reminders to show.",
      go: "Go",
      close: "Close",
      customerCalendar: "Customer Calendar",

      // new
      errorTitle: "Error",
      infoTitle: "Info",
      ok: "OK",
      cancel: "Cancel",
      confirm: "Confirm",

      notificationsFetchError: "There was a problem fetching notifications.",
      notifDeleteFailed: "❌ Failed to delete the notification.",
      adminOnly: "This action is restricted to administrators.",
      clearAllConfirmTitle: "Delete all notifications?",
      clearAllConfirmDesc:
        "This will permanently delete all notifications. Do you want to continue?",
      confirmYesDelete: "Yes, delete",
      someDeleteFailed: "❌ Some notifications could not be deleted.",
      clearAllFailed: "❌ An error occurred while deleting notifications.",
      clearedAll: "All notifications were deleted.",

      createdAt: "Created:",
      readAt: "Opened:",
      timeLabel: "Time:",
      defaultNote: "Reminder",
      notifDeleteAria: "Delete notification",
      notifToggleAria: "Open/close notifications",
      remToggleAria: "Open/close reminder (calendar) menu",
      goToCustomerRowTitle: "Go to customer row",
      closeThisReminderTitle: "Close this reminder",

      requestLabel: "Request:",
      grantMailLabel: "Grant Mail Permission",
      approvalSentence:
        "{{requester}} wants to assign mail permission to {{target}}.",
      noteLabel: "Note:",
      approveBtn: "Approve",
      rejectBtn: "Reject",

      pushMenuTitle: "Background Notifications",
      pushMenuAria: "Background notification options",
      enableDeviceTitle: "Enable this device for subscription",
      enableNotificationsForDevice: "Allow notifications on this device",
      enablingDevice: "Enabling device…",
      subscribeThisDevice: "Subscribe this device",
      subscribing: "Subscribing…",
      subscribeSuccess: "Push subscription enabled for this device.",
      subscribeAdminSuccess: "Background notifications have been enabled.",
      subscribeFailed: "Subscription could not be started.",
      pushPrefUpdated: "Background notification preference updated.",
      pushFreqUpdated: "Background notification frequency updated.",
      prefSaveFailed: "Could not save preference.",
      pushOff: "Off",
      pushAlways: "Always",
      push1h: "Every 1 hour",

      reminderCloseFailed: "Could not close the reminder.",
      reminderClosed: "Reminder closed.",
      networkReminderCloseFailed:
        "Network error. Reminder could not be closed.",
      reminderModalTitle: "Create Calendar",
      reminderCreateFailed: "An error occurred while writing to BE.",
      reminderCreated: "Calendar created.",
    },

    // ===== NEW: Visitors namespace (English) =====
    visitors: {
      dbPanelTitle: "Database",
      usageSufficient: "Sufficient Space",
      usageSomeLeft: "Still Room",
      usageConsiderCleanup: "Consider backup & cleanup soon",
      usageBackupDelete: "Back up & delete data",
      capacity: "Capacity:",
      unit: "Unit:",
      save: "Save",
      reset: "Reset",
      compute: "Calculate",
      totalUsage: "Total Usage :",
      lastUpdated: "· Last updated :",
      errorTitle: "Error",
      infoTitle: "Info",
      successTitle: "Done",
      ok: "OK",
      cancel: "Cancel",
      confirm: "Confirm",

      dbCapacityReadErrorPrefix:
        "Could not read capacity (LocalStorage/JSON).\n\nDetail: {{detail}}",
      dbCapacityUpdated: "Database capacity updated.",
      dbCapacityReset: "Capacity reset to default.",
      dbCalcTooltip: "Calculate DB usage now",

      tableTitle: "Customer Table",
      clearSelection: "Clear Selection",
      selectAll: "Select All",
      assignSelected: "Assign Selected to User",
      bulkReminder: "Bulk Calendar",
      deleteSelected: "Delete Selected",
      sendBulkMail: "Send Bulk Mail",
      newCustomerToggleOpen: "New Customer Entry",
      newCustomerToggleClose: "Hide Form",

      newCustomerTitle: "New Customer Entry",
      namePlaceholder: "Name (Required)",
      phonePlaceholder: "Phone (+90 XXX XXX XX XX)",
      emailPlaceholder: "E-mail",
      provinceSelect: "Select Province",
      districtSelect: "Select District",
      typeSelect: "Select Type",
      modelSelect: "Select Model",
      otherModelPlaceholder: "Specify model",
      messagePlaceholder: "Message",
      notesPlaceholder: "Notes (about customer/product)",
      saveToPreview: "Save to Preview",

      previewBoxTitle: "Data to be saved:",
      colName: "Name",
      colPhone: "Phone",
      colEmail: "Email",
      colProvinceDistrict: "Province / District",
      colType: "Type",
      colModel: "Model",
      colMessage: "Message",
      colNotes: "Notes",
      submitAndPublish: "Submit & Publish",
      cancelBtn: "Cancel",

      bulkSubjectPlaceholder: "Subject",
      filesReady: "Files uploaded successfully, ready to send.",
      bulkBodyPlaceholder: "Write your message here...",
      bulkUploadTooLarge: "{{name}} exceeds 25MB and was not uploaded.",
      bulkNoSelection: "No customers selected.",
      bulkSendConfirmTitle: "Confirm Send",
      bulkSendConfirmMsg:
        "Bulk email will be sent to {{count}} recipients. \n Do you confirm?",
      send: "Send",
      sent: "Mail Sent!",
      sendFailed: "Sending failed.",
      sendFailedNetwork: "Sending failed (network error).",

      searchPlaceholder: "Search by name or phone...",
      sortNewest: "Newest First",
      sortOldest: "Oldest First",
      sortPriceAsc: "Price Asc",
      sortPriceDesc: "Price Desc",
      sortNameAsc: "Name (A-Z)",
      sortNameDesc: "Name (Z-A)",
      sourceAll: "All Records",
      readFilterAll: "Read / Unread",
      readOnly: "Read Only",
      unreadOnly: "Unread Only",
      missingAll: "Missing Data (All)",
      missingPhone: "Phone Missing ({{count}})",
      missingEmail: "Email Missing ({{count}})",
      missingProvinceDistrict: "Province/District Missing ({{count}})",
      missingModel: "Model Missing ({{count}})",
      missingPrice: "Price Missing ({{count}})",
      missingSold: "Not Sold ({{count}})",

      thSelect: "✔",
      thName: "Name",
      thPhone: "Phone",
      thEmail: "Email",
      thProvinceDistrict: "Province / District",
      thModel: "Model",
      thPrice: "Price",
      thSold: "Sale",
      thSource: "Source",
      thActions: "Actions",
      thCreatedAt: "Created",

      edit: "Edit",
      deleting: "Deleting...",
      delete: "Delete",
      sold: "Sold",
      unsold: "Not Sold",

      message: "Message:",
      customerProductNote: "Customer & Product Note:",
      notesInputPlaceholder: "Enter note...",
      queueLoading: "Queue loading…",
      queueEmpty: "No queued items for this customer.",
      queueDeleteTooltip: "Delete this queue item",
      queueTitle: "Calendar queue (you can delete with X)",

      inputName: "Name",
      inputPhone: "Phone(+90 XXX XXX XX XX)",
      inputEmail: "E-mail",
      selectProvince: "Select Province",
      selectDistrict: "Select District",
      selectModel: "Select Model",
      otherModelWrite: "Write model",
      soldYes: "Sold",
      soldNo: "Not Sold",
      saveBtn: "Save",
      calendarBtn: "Calendar",
      revertBtn: "Cancel",

      newEmail: "Send New Email",
      emailHistory: "Email History",
      emailHistoryTooltip: "Open all Gmail threads for this customer",
      singleSubjectPlaceholder: "Subject",
      singleBodyPlaceholder: "Write your message here...",
      emailNoAddress: "No email for this record.",

      pleaseSelectCustomer: "Please select a customer first.",
      invalidEmail: "Please enter a valid email (must contain '@').",
      nameRequired: "Name is required.",
      confirmDeleteTitle: "Delete Confirmation",
      confirmDeleteMsg: '"{{name}}" will be deleted. \n Do you confirm?',
      deletedSuccess: "{{name}} has been deleted",
      deleteFailed: "Delete failed.",
      bulkDeleteConfirmTitle: "Bulk Delete Confirmation",
      bulkDeleteConfirmMsg:
        "{{count}} selected customers will be deleted. \n Do you confirm?",
      bulkDeleteSomeFailed: "Delete partially/unsuccessful.",
      assignTitle: "Assign Selected to User",
      chooseUser: "Choose a user",
      continue: "Continue",
      assignSelectUserError: "Please choose a user to assign.",
      assignConfirmTitle: "Assign Confirmation",
      assignConfirmMsg:
        '{{count}} selected customers will be assigned to "{{displayName}}". Do you confirm?',
      assignedSuccess: 'Selected customers were assigned to "{{displayName}}".',
      assignedFailed: "Assignment partially/unsuccessful.",
      assignFailed: "Assignment failed.",

      updateConfirmTitle: "Save Confirmation",
      updateConfirmMsg:
        'Changes will be saved for "{{name}}". \n Do you confirm?',
      updatedSuccess: "{{name}} has been updated",
      updatedFail: "{{name}} could not be updated",

      submitFail: "{{name}} could not be saved to Customer Table",
      submitSuccess: "{{name}} has been saved to Customer Table",

      singleSendConfirmTitle: "Confirm Send",
      singleSendConfirmMsg:
        'Mail will be sent to "{{name}}" ({{email}}). \n Do you confirm?',
      mailSent: "Mail Sent!",

      assignUserPlaceholder: "— Choose user —",
      go: "Go",
      sourceForm: "form",
      bulkDeletingTitle: "Processing",
      bulkDeletingMessage: "Deleting customers. Please do not close this page.",
      confirmYesDelete: "Yes, Delete",
    },
    sidebar: {
      ariaOpenMenu: "Open Menu",
      ariaCloseMenu: "Close Menu",
      menuTooltip: "Menu",
      brand: "Control Panel",
      itemVisitors: "Customers Table",
      itemSettings: "Settings",
      logout: "Log out",
    },
    users: {
      unassigned: "—Unassigned—",
      noAccess: "You do not have permission to view this page.",
      info: "Info",
      error: "Error",
      done: "Done",
      ok: "OK",
      cancel: "Cancel",
      confirm: "Confirm",
      warning: "Warning",
      and: "and",

      teamOps: "Team Operations",
      customerPolicyOps: "Customer Table Policies",
      newUserToggleShow: "Add New User",
      newUserToggleHide: "Hide Form",

      bulkStatusTitle: "Bulk Account Status",
      bulkStatusOpenBtn: "Bulk Account Status ({count})",
      bulkStatusHelp: "Choose an action for {{count}} selected users.",
      bulkMakeActive: "Make Selected Active",
      bulkMakePassive: "Make Selected Passive",

      searchPlaceholder: "Search by user or team...",
      allTeamsOption: "All Teams",
      userOptionAll: "User (all)",

      thPick: "✔",
      thUsername: "Username",
      thRole: "Role",
      thStatus: "Status",
      thTeam: "Team",
      thPerms: "Permissions",
      thActions: "Actions",

      statusActive: "Active",
      statusPassive: "Passive",
      accountStatus: "Account Status",
      setActive: "Active",
      setPassive: "Passive",
      accountStatusText: "Account Status: {{status}}",

      managePerms: "Manage Permissions",
      updatePerms: "Update Permissions",
      updating: "Saving...",
      update: "Save",
      revert: "Cancel",
      permTam: "Full Access",
      permGeneral: "Contact Settings",
      permRegions: "Service Regions",
      permContent: "Content Management",
      permUsers: "Account Management",
      permMail: "Send Mail",
      permDelete: "Delete Operations",
      permDatabase: "Database",
      showPerms: "Show permissions",
      hidePerms: "Hide permissions",
      onlyRootCanChangeUsers: "Only root admin can change this",
      usersPermLocked: "Always disabled for non-team leaders",

      manageRole: "Manage Role",
      updateRole: "Update Role",
      roleAdmin: "Administrator",
      roleAgent: "Agent",
      roleOther: "Other",
      roleOtherPlaceholder: "Enter role",

      teamSection: "Team",
      manageTeam: "Manage Team",
      leader: "Leader",

      securityOps: "Security",
      resetPassword: "Reset Password",
      deleteUserBtn: "Delete User",

      noUsersHere: "No users at this level.",
      pathTitle: "{{path}}",

      createUserTitle: "Create New User",
      usernamePh: "*Username",
      pwdPh: "Password",
      pwd2Ph: "Repeat Password",
      showPwd: "Show password",
      hidePwd: "Hide password",
      showPwd2: "Show password",
      hidePwd2: "Hide password",
      roleSelect: "Select Role",
      otherRoleInput: "Enter role",
      pickTeamForThisUser: "Select Team for This User",
      selectedTeam: "Selected team:",
      optionalPickTeam: "(Optional) Click to assign a team.",
      addUser: "Add",
      adding: "Adding...",
      usernameAlreadyExists: "This username is already taken.",
      passwordPolicy:
        "Password must be at least 8 chars, incl. 1 uppercase, 1 digit and 1 special char.",
      passwordsMismatch: "Passwords do not match ❌",
      usernameMissing: "Please enter a username.",
      passwordMissing: "Please enter a password.",
      roleMissing: "You did not select a Role for “{{username}}”.",
      confirmCreateTitle: "Confirm",
      confirmCreateMsg: "User “{{username}}” will be created. Do you confirm?",
      createdUser: "User Created",

      permsNoChange: "No permission changes for “{{username}}”.",
      permsChangedConfirmTitle: "Confirm",
      permsChangedConfirmMsg:
        "Permissions for “{{username}}” will change.\nChanges: {{changes}}\nDo you confirm?",
      permsSaved: "Permissions Updated",
      permsSaveFailed: "Failed to update permissions ❌",
      leaderMailInfo: "Mail permission will be finalized after Owner approval.",

      roleAlreadySame: "Role for “{{username}}” is already “{{role}}”.",
      roleChangeConfirm:
        "Role for “{{username}}” will change “{{oldRole}}” → “{{newRole}}”. Do you confirm?",
      roleSaved: "Role Updated",
      roleSaveFailed: "Role update failed ❌",

      statusAlready: "“{{username}}” is already {{status}}.",
      statusChangeConfirm:
        "Account status for “{{username}}” will be set to {{status}}. Do you confirm?",
      statusSaved: "Account Active Status Updated ",
      statusSaveFailed: "Failed to update status ❌",

      teamModalTitle: "{{username}} – Team Settings",
      teamName: "Team Name",
      teamNone: "—Unassigned—",
      isLeader: "This user is Team Leader",
      teamNote:
        "Note: A team can have multiple leaders. You can enable “Leader” for any users you want.",
      teamSaveFailed: "Failed to update team settings",
      teamSaved: "Team settings updated",

      newUserTeamTitle: "Team Settings – New User",
      notSelected: "—Not selected—",
      makeLeader: "Make this user a Team Leader",

      wizardTitleMain: "Team Operations",
      wizardNewTeam: "Create New Team",
      wizardMergePick: "Merge Teams ",
      wizardMergeHow: "How would you like to merge?",
      wizardMergeTargetNew: "Create New Team & Merge",
      wizardMergeTargetExisting: "Assign to Existing Team",
      wizardDelete: "Delete Team",

      deletePickTitle: "Team to Delete",
      deletePickNone: "— Select Team —",
      deleteImpactDirect: "Directly in this team: {{count}} user(s)",
      deleteImpactDesc: "In sub-branches: {{count}} user(s)",
      deleteImpactNote:
        "This action cannot be undone. Sub-branches are kept; paths are shortened.",
      deleteConfirmTitle: "Delete Team",
      deleteConfirmBtn: "Yes, Delete",
      deletePickInfo: "Please select a team to delete.",
      teamDeleted: "Team deleted. Sub-hierarchy preserved.",

      filterTeamLabel: "Team Filter",
      usersLabel: "Users",
      newTeamNameLabel: "New Team Name",
      newTeamNamePh: "New team name (e.g., Aegean Region)",
      newTeamNameHint: "Tip: Selected users will be placed under this name.",
      createNoUsersConfirm: "No users selected. Create the team anyway?",
      assignDone: "Team “{{team}}” created{{suffix}}",
      assignSuffix: " and {{count}} user(s) assigned.",
      createAndAssign: "Create & Assign",
      creatingAssigning: "Assigning...",

      mergeSources: "Source Teams",
      next: "Next",
      back: "Back",
      pickAtLeastOne: "Please select at least one source team.",
      mergeHowNew: "Create new team and merge",
      mergeHowExisting: "Assign to an existing team",
      newTargetName: "New Target Team Name",
      newTargetPh: "New target team name",
      newTargetHint: "Selected teams will be merged under this name.",
      mergeConfirm:
        "{{count}} selected team(s) ({{list}}) will be merged under “{{target}}”.\nDo you confirm?",
      merging: "Merging...",
      merged: "Teams merged (DB updated).",

      pickMainTeam: "Select Main Team",
      otherTeamsAttach:
        "Other selected teams will be attached under this main team.",
      needMainTeam:
        "Please select a main team (others will be attached under it).",

      policyTitle: "Customer Table Policies",
      teamFilter: "Team",
      pickUser: "User",
      rootNote:
        "Root admin already sees and assigns all; policy cannot be changed.",
      policyModesTitle: "Customer Table Authorizations",
      defaultMark: "Default",
      fullMark: "Full Access",
      limitedMark: "Limited",
      noneMark: "No Access",
      leaderModeTitle: "Team leaders:",
      memberModeTitle: "Team members:",
      leaderModeDesc:
        "Can see customers of their team and sub-teams and assign within the team;",
      memberModeDesc:
        "Can only see customers assigned to themselves and cannot assign.",
      important: "Important",
      fullWarn: "Give this permission only to leaders you trust",
      limitedDesc:
        "All leaders and users can only see their own customers; no assignment.",
      noneDesc: "Selected user cannot see or assign any customers.",
      policyReset: "Reset",
      policySave: "Save",
      policySaving: "Saving...",
      policyResetting: "Resetting...",
      policyPickUserError: "Please choose a user.",
      policyRootBlocked:
        "Root admin already sees and assigns; policy cannot be changed.",
      policySaved: "Customer table policy saved.",
      policyResetDone: "Policy reset (reverted to default).",
      policySaveFail: "Could not save",
      policyResetFail: "Could not reset",

      deleteUserTitle: "Delete User",
      deleteUserConfirm:
        "Are you sure you want to delete “{{username}}”? This cannot be undone.",
      deleting: "Deleting...",
      deleted: "User deleted ✅",
      deleteFailed: "Delete failed ❌",

      resetPwdTitle: "Reset Password for {{username}}",
      newPwd: "New Password",
      newPwdAgain: "New Password (Repeat)",
      pwdPolicyHint:
        "Password must be at least 8 characters, with 1 uppercase, 1 digit, and 1 special character.",
      pwdMismatch: "Passwords do not match.",
      pwdSave: "Save",
      pwdSaving: "Saving...",
      pwdSaved: "Password updated ✅",
      pwdSaveFail: "Password could not be updated ❌",

      dialogOK: "OK",
      dialogClose: "Close",

      usersFetchFail: "Failed to fetch users ❌",
      assignPickUser: "Please choose a user to assign.",
    }, // en (örnek çeviri)
    content: {
      sections: {
        product: "Product",
        assembly: "Assembly",
        commitment: "Commitment",
        viessmann: "Viessmann",
        baymak: "Baymak",
        airfel: "Airfel",
        otherBrands: "Other Brands",
        about: "About",
        announcements: "Announcements",
      },
      infoTitle: "Info",
      successTitle: "Success",
      errorTitle: "Error",
      confirmTitle: "Confirm",
      ok: "OK",
      cancel: "Cancel",
      confirm: "Confirm",
      addTitleBtn: "+ Add Title",
      addPairBtn: "Add Title & Body",
      updateBtn: "Update",
      revertBtn: "Revert",
      publishBtn: "Publish",
      tooltips: {
        open: "Open",
        close: "Close",
        addTitle: "Add Title",
        addPair: "Add Title & Body",
        removeTitle: "Delete title",
        removePair: "Delete pair",
      },
      labels: {
        title: "Title",
        contentTitle: "Content Title",
        titleN: "Title #{{n}}",
        bodyN: "Body #{{n}}",
      },
      previousVersion: "Previous Version",
      prev: {
        titleN: "Title {{n}}:",
        bodyN: "Body {{n}}:",
      },
      messages: {
        updated: '"{{section}}" updated',
        reverted: '"{{section}}" reverted',
        published: "Content published",
        notPublished: "Content not published",
      },
      errors: {
        generic: "Error: {{msg}}",
        updateFailed: "Update failed",
        revertFailed: "Revert failed",
        saveFailed: "Save failed",
      },
      confirmBlocks: {
        publish: {
          title: "Publish – Confirm",
          message:
            "All sections will be published and current versions will be stored as history.\nDo you want to continue?",
          confirm: "Yes, Publish",
        },
        update: {
          title: "Update – Confirm",
          message:
            "{{section}} will update {{count}} rows of content/titles.\nThe current version will be archived.",
          confirm: "Yes, Update",
        },
        revert: {
          title: "Revert – Confirm",
          message:
            "{{section}} will be reverted.\nThe current version will be archived as previous.",
          confirm: "Yes, Revert",
        },
        add: {
          title: "Add – Confirm",
          messageTitle: "A new title will be added to {{section}}.",
          messagePair: "A new Title & Body pair will be added to {{section}}.",
          confirm: "Yes, Add",
        },
        remove: {
          title: "Delete – Confirm",
          message: "{{section}} → {{kind}} #{{n}} will be deleted.",
          confirm: "Yes, Delete",
        },
      },
    },
    // en
    disabledRegions: {
      infoTitle: "Info",
      successTitle: "Success",
      errorTitle: "Error",
      confirmTitle: "Confirm",
      ok: "OK",
      cancel: "Cancel",
      confirm: "Confirm",

      buttons: {
        add: "Add",
        adding: "Adding...",
        delete: "Delete",
      },

      placeholders: {
        searchProvince: "Search province...",
        searchDistrict: "Search district...",
      },

      filters: {
        all: "All",
        enabledOnly: "Enabled only",
        disabledOnly: "Disabled only",
      },

      labels: {
        enabled: "Enabled",
        disabled: "Disabled",
        registered: "registered",
        alreadyExists: "This district already exists",
        selectDistrictPlaceholder: "-- Select District --",
      },

      table: {
        province: "Province",
        district: "District",
        status: "Status",
        empty: "No records found.",
      },

      tooltips: {
        filterStatus: "Filter by status",
        selectProvince: "Select province",
        selectDistrict: "Select district",
        setEnabled: "Set enabled",
        setDisabled: "Set disabled",
        delete: "Delete record",
      },

      messages: {
        added: "Region added",
        notAdded: "Region could not be added",
        deleted: "Region deleted",
        notDeleted: "Region could not be deleted",
        statusUpdated: "Service status updated",
        statusNotUpdated: "Service status could not be updated",
        selectDistrict: "Please select a district.",
        alreadyState: "{{province}} / {{district}} is already {{state}}",
      },

      confirmBlocks: {
        add: {
          message: "{{province}} / {{district}} will be added. Do you confirm?",
          confirm: "Yes, Add",
        },
        delete: {
          message:
            "{{province}} / {{district}} will be deleted. Do you confirm?",
          confirm: "Yes, Delete",
        },
        toggle: {
          message:
            "Service status of {{province}} / {{district}} will be set to {{state}}. Do you confirm?",
          confirm: "Yes, Update",
        },
      },
    }, // en
    exportData: {
      titles: {
        info: "Info",
        success: "Success",
        error: "Error",
        confirm: "Confirm",
        adminAuth: "Admin Verification",
        deleteAndDownload: "Confirm – Delete & Download",
      },
      headings: { downloadData: "Download Data" },
      buttons: {
        ok: "OK",
        cancel: "Cancel",
        confirm: "Confirm",
        submit: "Confirm & Send",
        send: "Send",
        sending: "Sending...",
        generatePassword: "Generate Password",
        downloadData: "Download Data",
        clearAndDownload: "Clear & Download",
        downloadAndDelete: "Yes, Download & Delete",
        confirmAndSend: "Confirm & Send",
        abort: "Abort",
        copy: "Copy",
      },
      placeholders: {
        adminPassword: "Enter admin password",
      },
      tooltips: {
        toggleSection: "Expand/collapse section",
      },
      labels: {
        zipPassword: "ZIP Password",
        passwordHidden: "(hidden, only copyable)",
        passwordExpires: "⚠️ This password will expire in 5 minutes.",
      },
      customerOptions: {
        all: "Download all",
        half: "Download half",
        quarter: "Download a quarter",
      },
      moduleLabels: {
        content: "Content Management",
        users: "User Account Management",
        customerChanges: "Customer Table Changes",
        contact: "Contact Settings",
        regions: "Service Regions",
        customerTable: "Customer Table",
      },
      messages: {
        passwordGenerated: "Password generated. Please copy it.",
        passwordNotGenerated: "Password could not be generated",
        passwordCopied: "Password copied to clipboard",
        passwordCopyFailed: "Failed to copy password",
        generatePasswordFirst: "You must generate the password first",
        copyPasswordFirst: "Copy the password first",
        selectAtLeastOne: "Please select at least one item",
        selectAtLeastOneNice: "Please select at least one file",
        enterAdminPassword: "Please enter the admin password",
        zipSent: "Encrypted ZIP sent to admin Gmail",
        sendFailed: "Failed to send ❌",
      },
      confirmSummaries: {
        shared: {
          reminders:
            "Please store the ZIP password safely and extract the archive to an appropriate directory.",
          continue: "Do you want to continue?",
        },
        customer: {
          title: "Selection: Customer Table",
          body1:
            "Upon confirmation, selected customer records will be prepared into an encrypted ZIP and DELETED FROM THE SYSTEM.",
        },
        monthly: {
          header:
            "The following data will be added to the encrypted ZIP and, after confirmation, DELETED FROM THE SYSTEM:",
          none: "- No matching data selected (month/module mismatch)",
        },
      },
    },
    generalSettings: {
      // Titles
      titles: {
        info: "Info",
        success: "Success",
        error: "Error",
        warn: "Warning",
        confirm: "Confirm",
      },

      // Buttons
      buttons: {
        ok: "OK",
        cancel: "Cancel",
        confirm: "Confirm",
        save: "Save",
        saving: "Saving...",
      },

      // Form labels
      labels: {
        address: "Address",
        phoneRaw: "Phone (raw)",
        email: "E-mail",
        taxNo: "Tax No",
        mersisNo: "MERSIS No",
      },

      // Status/helpers
      status: {
        loading: "Loading...",
      },

      // Messages
      messages: {
        fetchFail: "Contact information could not be loaded",
        fillAll: "You must fill in all fields!",
        invalidEmail: 'Please enter a valid e-mail (must contain "@").',
        invalidPhone:
          "Phone number must be 10 digits (e.g., +90 5xx xxx xx xx).",
        noChanges: "You didn't make any changes.",
        // Confirmation dialog
        confirmSaveTitle: "Confirm",
        confirmSaveBtn: "Yes, Save",
        confirmSaveMsg:
          "Changes will be applied to {{fields}} {{scope}}. Do you confirm?",
        scopeSingular: "field",
        scopePlural: "fields",

        // Save results
        updateSuccess: "Contact information updated",
        updateFail: "Contact information could not be updated",
      },
    },
    userVisitInfo: {
      titles: {
        list: "User Visit List",
      },
      empty: "No records yet.",
      headers: {
        user: "User",
        ip: "IP",
        device: "Device",
        location: "Location",
        lastOnline: "Last Online",
        lastOffline: "Last Offline",
        status: "Status",
      },
      status: {
        online: "Online",
        offline: "Offline",
      },
    },
    login: {
      title: "Deniz Teknik Admin Login",
      labels: {
        username: "Username",
        password: "Password",
        rememberMe: "Remember me for 30 days",
      },
      buttons: {
        login: "Sign In",
        verify: "Verify",
      },
      recaptcha: {
        required: "Please complete the reCAPTCHA verification.",
      },
      messages: {
        gpsRequired: "Location permission not granted (GPS required).",
        codeSent: "A verification code has been sent to your Gmail address.",
        codePlaceholder: "6-digit code",
        invalidCredentials: "Invalid username or password.",
        serverUnreachable: "Cannot reach the server.",
        invalidOrExpiredCode: "Code is invalid or expired.",
        verificationFailed: "Verification failed.",
      },
      links: {
        forgotPassword: "I forgot my password",
        changeUsername: "Change Username",
        changeSecurityQuestion: "Change Security Question",
      },
    },
    securityReset: {
      title: "Change Security Question",
      labels: {
        email: "E-mail",
        code: "Code",
        securityQuestion: "Security Question",
        newQuestion: "New Question",
        newAnswer: "New Answer",
        newAnswerAgain: "New Answer (Repeat)",
      },
      buttons: {
        sendCode: "Send Code",
        verify: "Verify",
        save: "Save",
      },
      messages: {
        emailInvalid: "Invalid e-mail.",
        serverUnreachable: "Could not reach the server.",
        verifyFailed: "Verification failed.",
        serverError: "Server error.",
        updated: "Security question updated ✅",
        updateFailed: "Could not update.",
      },
    },
    passwordReset: {
      title: "Password Reset",
      labels: {
        username: "Username",
        email: "E-mail",
        code: "Code",
        securityQuestion: "Security Question",
        newPassword: "New Password",
      },
      buttons: {
        sendCode: "Send Code",
        verify: "Verify",
        changePassword: "Change Password",
      },
      messages: {
        userOrEmailInvalid: "Invalid username or e-mail.",
        serverUnreachable: "Could not reach the server.",
        verifyFailed: "Verification failed.",
        serverError: "Server error.",
        resetFailed: "Password could not be reset.",
      },
    },
    settingsPage: {
      status: { loading: "Loading..." },
      headings: {
        general: "Contact Settings",
        regions: "Service Regions",
        content: "Content Management",
        users: "User Account Management",
        visits: "User Visit Info",
        export: "Download Data",
      },
    },
    reminder: {
      titles: { createCalendar: "Create Calendar" },
      buttons: { cancel: "Cancel", create: "Create", saving: "Saving…" },
      labels: {
        datetime24h: "Date & Time (24h)",
        noteOptional: "Note (optional)",
        defaultNote: "Reminder",
      },
      placeholders: { note: "Write your reminder note…" },
    },
    reminderQueue: {
      titles: { createQueue: "Create Reminder Queue" },
      buttons: { cancel: "Cancel", create: "Create", saving: "Saving…" },
      labels: {
        datetime24h: "Date & Time (24h)",
        noteOptional: "Note (optional)",
        defaultNote: "Reminder",
      },
      placeholders: { note: "Write your reminder note…" },
    },
  },
};

// SSR/build guard
const getSavedLang = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return localStorage.getItem("lang");
    }
  } catch {/* empty */}
  return null;
};

const fallbackLng = "tr";
const lng = getSavedLang() || fallbackLng;

i18n.use(initReactI18next).init({
  resources,
  lng,
  fallbackLng,
  defaultNS: "header",
  ns: [
    "header",
    "content",
    "visitors",
    "users",
    "sidebar",
    "generalSettings",
    "exportData",
    "disabledRegions",
  ],
  interpolation: { escapeValue: false },
});

export default i18n;
