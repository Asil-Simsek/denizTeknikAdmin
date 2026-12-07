package com.denizteknic.backend.config;

import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import java.io.IOException;

@Component
public class NoIndexFilter implements Filter {
  @Override
  public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain)
      throws IOException, ServletException {
    HttpServletResponse resp = (HttpServletResponse) res;
    resp.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    chain.doFilter(req, res);
  }
}
