package com.freshguard.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    
    private static final Logger logger = LoggerFactory.getLogger(JwtAuthenticationFilter.class);
    
    @Autowired
    private JwtUtil jwtUtil;
    
    @Autowired
    private UserDetailsServiceImpl userDetailsService;
    
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        
        String requestPath = request.getRequestURI();
        String requestMethod = request.getMethod();
        logger.info("JWT Filter - Request: {} {}", requestMethod, requestPath);
        
        final String authorizationHeader = request.getHeader("Authorization");
        logger.info("JWT Filter - Authorization header present: {}", authorizationHeader != null);
        
        String username = null;
        String jwt = null;
        
        try {
            if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {
                jwt = authorizationHeader.substring(7);
                logger.info("JWT Filter - JWT token extracted");
                username = jwtUtil.extractUsername(jwt);
                logger.info("JWT Filter - Username extracted: {}", username);
            }
            
            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = this.userDetailsService.loadUserByUsername(username);
                logger.info("JWT Filter - User details loaded for: {}", username);
                
                if (jwtUtil.validateToken(jwt, userDetails)) {
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails, null, userDetails.getAuthorities());
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                    logger.info("JWT Filter - Authentication set for user: {}", username);
                } else {
                    logger.info("JWT Filter - Token validation failed for user: {}", username);
                }
            }
        } catch (Exception e) {
            logger.warn("JWT Filter - Exception during JWT processing: {} - {}", e.getClass().getSimpleName(), e.getMessage());
            // If JWT is expired or invalid, simply continue without authentication
            // This allows public endpoints like /api/auth/login to work even with an expired token
        }
        
        logger.info("JWT Filter - Continuing filter chain for: {} {}", requestMethod, requestPath);
        filterChain.doFilter(request, response);
    }
}
