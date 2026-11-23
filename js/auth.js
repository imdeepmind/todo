/**
 * Minimal TODO - Client-side Auth Flow (Phase 1: Mock/UI Flow)
 */

document.addEventListener('DOMContentLoaded', () => {
    // Theme Management
    const themeToggle = document.getElementById('theme-toggle');
    const sunIcon = themeToggle ? themeToggle.querySelector('.sun-icon') : null;
    const moonIcon = themeToggle ? themeToggle.querySelector('.moon-icon') : null;
    let isDarkMode = localStorage.getItem('theme') === 'dark';

    const updateTheme = () => {
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
            document.body.classList.remove('light-mode');
            if (sunIcon) sunIcon.style.display = 'none';
            if (moonIcon) moonIcon.style.display = 'block';
        } else {
            document.body.classList.add('light-mode');
            document.body.classList.remove('dark-mode');
            if (sunIcon) sunIcon.style.display = 'block';
            if (moonIcon) moonIcon.style.display = 'none';
        }
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    };

    updateTheme();

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            isDarkMode = !isDarkMode;
            updateTheme();
        });
    }

    // Helper: Show Alert
    const showAlert = (message, type = 'error') => {
        const alertEl = document.getElementById('auth-alert');
        if (!alertEl) return;
        alertEl.textContent = message;
        alertEl.className = `auth-alert visible ${type}`;
    };

    const clearAlert = () => {
        const alertEl = document.getElementById('auth-alert');
        if (!alertEl) return;
        alertEl.textContent = '';
        alertEl.className = 'auth-alert';
    };

    // Check URL parameters for status messages
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('verified') === 'true') {
        showAlert('Email verified successfully! You can now sign in.', 'success');
    } else if (urlParams.get('registered') === 'true') {
        showAlert('Registration initiated. Please verify your email.', 'success');
    } else if (urlParams.get('reset') === 'true') {
        showAlert('Password reset successfully! Please sign in with your new password.', 'success');
    }

    // Handle Login Page
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('login-email');
            const passwordInput = document.getElementById('login-password');
            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';

            if (!email || !password) {
                showAlert('Please provide both email and password.');
                return;
            }

            // Simulate login success in Phase 1
            showAlert('Signing in...', 'success');
            const mockSession = {
                email: email,
                token: 'mock-auth-token-' + Date.now(),
                verified: true,
                provider: 'up-auth'
            };
            localStorage.setItem('auth_session', JSON.stringify(mockSession));

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 500);
        });
    }

    // Handle Registration Page
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('register-email');
            const passwordInput = document.getElementById('register-password');
            const confirmInput = document.getElementById('register-confirm-password');

            const email = emailInput ? emailInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';
            const confirm = confirmInput ? confirmInput.value : '';

            if (!email || !password) {
                showAlert('Please fill in all fields.');
                return;
            }

            if (password.length < 6) {
                showAlert('Password must be at least 6 characters.');
                return;
            }

            if (password !== confirm) {
                showAlert('Passwords do not match.');
                return;
            }

            // Store pending email for OTP verification
            sessionStorage.setItem('pending_verification_email', email);
            showAlert('Account created! Redirecting to email verification...', 'success');

            setTimeout(() => {
                window.location.href = `verify-otp.html?email=${encodeURIComponent(email)}`;
            }, 600);
        });
    }

    // Handle OTP Verification Page
    const otpForm = document.getElementById('otp-form');
    if (otpForm) {
        const targetEmailEl = document.getElementById('otp-target-email');
        const emailFromParam = urlParams.get('email');
        const pendingEmail = emailFromParam || sessionStorage.getItem('pending_verification_email') || 'your email';

        if (targetEmailEl) {
            targetEmailEl.textContent = pendingEmail;
        }

        otpForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAlert();

            const otpInput = document.getElementById('otp-input');
            const otpVal = otpInput ? otpInput.value.trim() : '';

            if (!otpVal || otpVal.length < 4) {
                showAlert('Please enter the verification code sent to your email.');
                return;
            }

            showAlert('Verification code confirmed! Redirecting to sign in...', 'success');

            setTimeout(() => {
                window.location.href = 'login.html?verified=true';
            }, 700);
        });

        const resendBtn = document.getElementById('resend-otp-btn');
        if (resendBtn) {
            resendBtn.addEventListener('click', () => {
                clearAlert();
                showAlert(`A new verification code has been sent to ${pendingEmail}.`, 'success');
            });
        }
    }

    // Handle Forgot Password Page
    const forgotForm = document.getElementById('forgot-form');
    if (forgotForm) {
        forgotForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAlert();

            const emailInput = document.getElementById('forgot-email');
            const email = emailInput ? emailInput.value.trim() : '';

            if (!email) {
                showAlert('Please enter your email address.');
                return;
            }

            sessionStorage.setItem('pending_reset_email', email);
            showAlert('Verification code sent! Redirecting...', 'success');

            setTimeout(() => {
                window.location.href = `reset-password.html?email=${encodeURIComponent(email)}`;
            }, 600);
        });
    }

    // Handle Reset Password Page
    const resetPasswordForm = document.getElementById('reset-password-form');
    if (resetPasswordForm) {
        const resetTargetEmailEl = document.getElementById('reset-target-email');
        const emailFromParam = urlParams.get('email');
        const resetEmail = emailFromParam || sessionStorage.getItem('pending_reset_email') || 'your email';

        if (resetTargetEmailEl) {
            resetTargetEmailEl.textContent = resetEmail;
        }

        resetPasswordForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearAlert();

            const otpInput = document.getElementById('reset-otp-input');
            const newPasswordInput = document.getElementById('reset-new-password');
            const confirmPasswordInput = document.getElementById('reset-confirm-password');

            const otp = otpInput ? otpInput.value.trim() : '';
            const newPassword = newPasswordInput ? newPasswordInput.value : '';
            const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : '';

            if (!otp || !newPassword || !confirmPassword) {
                showAlert('Please fill in all fields.');
                return;
            }

            if (otp.length < 4) {
                showAlert('Please enter a valid verification code.');
                return;
            }

            if (newPassword.length < 6) {
                showAlert('New password must be at least 6 characters.');
                return;
            }

            if (newPassword !== confirmPassword) {
                showAlert('Passwords do not match.');
                return;
            }

            showAlert('Password reset successfully! Redirecting to sign in...', 'success');

            setTimeout(() => {
                window.location.href = 'login.html?reset=true';
            }, 700);
        });

        const resendResetBtn = document.getElementById('resend-reset-otp-btn');
        if (resendResetBtn) {
            resendResetBtn.addEventListener('click', () => {
                clearAlert();
                showAlert(`A new password reset code has been sent to ${resetEmail}.`, 'success');
            });
        }
    }
});
