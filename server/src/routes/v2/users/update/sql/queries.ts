export const SELECT_USER_BEFORE_UPDATE = `SELECT
         u.id,
         u.email,
         u.status,
         cp.first_name,
         cp.last_name,
         cp.telephone AS telephone_number,
         cp.address_line1,
         cp.address_line2,
         cp.address_line3,
         cp.town,
         cp.county,
         cp.postcode,
         COALESCE(r.code, 'customer') AS role_code
       FROM users_v2 u
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = u.id
       LEFT JOIN user_roles_v2 ur ON ur.user_id = u.id
       LEFT JOIN roles_v2 r ON r.id = ur.role_id
       WHERE u.id = ?
       LIMIT 1`;

export const VERIFY_UPDATED_USER_EMAIL = 'UPDATE users_v2 SET email_verified = 1, email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP) WHERE id = ?';

export const INCREMENT_USER_TOKEN_VERSION = 'UPDATE users_v2 SET token_version = token_version + 1 WHERE id = ?';
