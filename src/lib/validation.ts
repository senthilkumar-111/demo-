export const COMMON_PASSWORDS = new Set([
  'password123',
  '1234567890',
  'qwerty12345',
  'agrimart123',
  'admin12345',
  'welcome123',
]);

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    return 'Enter a name between 2 and 100 characters.';
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Enter a valid email address, such as name@example.com.';
  }
  return null;
}

export function validateMobile(mobile: string): string | null {
  const trimmed = mobile.trim();
  if (!/^[6-9][0-9]{9}$/.test(trimmed)) {
    return 'Enter a valid 10-digit Indian mobile number.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 10 || password.length > 128) {
    return 'Use between 10 and 128 characters.';
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'This password is too common. Choose a stronger password.';
  }
  return null;
}

export function validatePinCode(pin: string): string | null {
  if (!/^[1-9][0-9]{5}$/.test(pin.trim())) {
    return 'Enter a valid 6-digit PIN code (cannot start with 0).';
  }
  return null;
}

export function validateVerificationFile(
  file: { name: string; type: string; size: number },
  kind: 'document' | 'image' = 'document',
): string | null {
  const maxBytes = kind === 'document' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  const allowedTypes =
    kind === 'document'
      ? ['application/pdf', 'image/jpeg', 'image/png']
      : ['image/jpeg', 'image/png', 'image/webp'];

  if (!allowedTypes.includes(file.type)) {
    return kind === 'document'
      ? `File '${file.name}' is not supported. Upload a PDF, JPG, or PNG file.`
      : `File '${file.name}' is not supported. Use JPG, PNG, or WebP images.`;
  }

  if (file.size > maxBytes) {
    const maxMb = kind === 'document' ? 10 : 5;
    return `File '${file.name}' exceeds ${maxMb} MB. Please choose a smaller file.`;
  }

  return null;
}
