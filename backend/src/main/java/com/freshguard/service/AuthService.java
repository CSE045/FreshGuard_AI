package com.freshguard.service;

import com.freshguard.dto.AuthResponse;
import com.freshguard.dto.LoginRequest;
import com.freshguard.dto.RegisterRequest;
import com.freshguard.entity.User;
import com.freshguard.repository.UserRepository;
import com.freshguard.security.JwtUtil;
import com.freshguard.security.UserDetailsServiceImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class AuthService {

    private static final Logger logger = LoggerFactory.getLogger(AuthService.class);
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private PasswordEncoder passwordEncoder;
    
    @Autowired
    private AuthenticationManager authenticationManager;
    
    @Autowired
    private JwtUtil jwtUtil;
    
    @Autowired
    private UserDetailsServiceImpl userDetailsService;
    
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email already registered");
        }
        
        User user = new User();
        user.setName(request.getName());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole("USER");
        
        user = userRepository.save(user);
        
        String token = generateToken(user.getEmail());
        
        return new AuthResponse(token, "Bearer", user.getId(), user.getEmail(), user.getName());
    }
    
    public AuthResponse login(LoginRequest request) {
        logger.info("Authentication started");
        try {
            authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
            );
            logger.info("Password verification result: true");
        } catch (AuthenticationException exception) {
            logger.info("Password verification result: false; failure type: {}", exception.getClass().getSimpleName());
            throw exception;
        }
        
        UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());
        logger.info("User lookup completed in authentication flow");
        java.util.Optional<User> userResult = userRepository.findByEmail(request.getEmail());
        logger.info("User found: {}", userResult.isPresent());
        User user = userResult.orElseThrow(() -> new RuntimeException("User not found"));
        
        logger.info("JWT generation started");
        String token = jwtUtil.generateToken(userDetails);
        logger.info("JWT generation completed");
        
        return new AuthResponse(token, "Bearer", user.getId(), user.getEmail(), user.getName());
    }
    
    private String generateToken(String email) {
        UserDetails userDetails = userDetailsService.loadUserByUsername(email);
        return jwtUtil.generateToken(userDetails);
    }
}
