export const PASSWORD_POLICY = {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecialChar: true,
};

export const validatePassword = (password: string): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!password) {
        errors.push("Password is required.");
        return { isValid: false, errors };
    }

    if (password.length < PASSWORD_POLICY.minLength) {
        errors.push(`Password must be at least ${PASSWORD_POLICY.minLength} characters long.`);
    }

    if (PASSWORD_POLICY.requireUppercase && !/[A-Z]/.test(password)) {
        errors.push("Password must contain at least one uppercase letter.");
    }

    if (PASSWORD_POLICY.requireLowercase && !/[a-z]/.test(password)) {
        errors.push("Password must contain at least one lowercase letter.");
    }

    if (PASSWORD_POLICY.requireNumber && !/\d/.test(password)) {
        errors.push("Password must contain at least one number.");
    }

    if (PASSWORD_POLICY.requireSpecialChar && !/[@$!%*?&]/.test(password)) {
        errors.push("Password must contain at least one special character (e.g. @, $, !, %, *, ?, &).");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
};
