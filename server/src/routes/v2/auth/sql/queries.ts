export const SELECT_USER_BY_EMAIL = `
  SELECT
    u.id,
    u.email,
    u.password_hash,
    u.status,
    u.token_version,
    cp.first_name,
    cp.last_name,
    cp.address_line1,
    cp.address_line2,
    cp.address_line3,
    cp.town,
    cp.county,
    cp.postcode,
    cp.telephone AS telephone_number,
    u.email_verified,
    COALESCE(r.code, 'customer') AS role_code
  FROM users_v2 u
  LEFT JOIN customer_profiles_v2 cp ON cp.user_id = u.id
  LEFT JOIN user_roles_v2 ur ON ur.user_id = u.id
  LEFT JOIN roles_v2 r ON r.id = ur.role_id
  WHERE u.email = ?
  LIMIT 1
`;

export const SELECT_USER_BY_ID = `
  SELECT
    u.id,
    u.email,
    u.password_hash,
    u.status,
    u.token_version,
    cp.first_name,
    cp.last_name,
    cp.address_line1,
    cp.address_line2,
    cp.address_line3,
    cp.town,
    cp.county,
    cp.postcode,
    cp.telephone AS telephone_number,
    u.email_verified,
    COALESCE(r.code, 'customer') AS role_code
  FROM users_v2 u
  LEFT JOIN customer_profiles_v2 cp ON cp.user_id = u.id
  LEFT JOIN user_roles_v2 ur ON ur.user_id = u.id
  LEFT JOIN roles_v2 r ON r.id = ur.role_id
  WHERE u.id = ?
  LIMIT 1
`;

export const UPDATE_LAST_LOGIN = 'UPDATE users_v2 SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?';

export const REVOKE_CURRENT_TOKEN = 'UPDATE users_v2 SET token_version = token_version + 1 WHERE id = ? AND token_version = ?';

export const INSERT_REGISTERED_USER = 'INSERT INTO users_v2 (email, password_hash, status) VALUES (?, ?, ?)';

export const INSERT_REGISTERED_PROFILE = 'INSERT INTO customer_profiles_v2 (user_id, first_name, last_name) VALUES (?, ?, ?)';

export const SELECT_CUSTOMER_ROLE = "SELECT id FROM roles_v2 WHERE code = 'customer' LIMIT 1";

export const INSERT_REGISTERED_ROLE = 'INSERT INTO user_roles_v2 (user_id, role_id) VALUES (?, ?)';

export const MARK_VERIFICATION_SENT = 'UPDATE email_verification_tokens_v2 SET sent_at = CURRENT_TIMESTAMP WHERE token_hash = ?';

export const SELECT_VERIFICATION_TOKEN = `SELECT t.user_id, t.used_at, t.expires_at,
              (t.expires_at <= CURRENT_TIMESTAMP) AS is_expired,
              u.email_verified
       FROM email_verification_tokens_v2 t
       INNER JOIN users_v2 u ON u.id = t.user_id
       WHERE t.token_hash = ?
       FOR UPDATE`;

export const VERIFY_USER_EMAIL = 'UPDATE users_v2 SET email_verified = 1, email_verified_at = CURRENT_TIMESTAMP WHERE id = ?';

export const MARK_VERIFICATION_USED = 'UPDATE email_verification_tokens_v2 SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ? AND used_at IS NULL';

export const SELECT_UNVERIFIED_USER = `SELECT u.id, u.email, u.email_verified, cp.first_name, cp.last_name
       FROM users_v2 u
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = u.id
       WHERE u.email = ?
       LIMIT 1
       FOR UPDATE`;

export const SELECT_RECENT_VERIFICATION_SENDS = `SELECT id
       FROM email_verification_tokens_v2
       WHERE user_id = ? AND created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 60 SECOND)
       LIMIT 1`;
