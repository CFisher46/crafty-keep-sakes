# Image Upload Error Handling Improvements

**Issue:** Image upload validation errors were not being displayed to users, resulting in silent failures and poor UX.

**Error Example:**
```
Error: Only JPG, PNG, WEBP or GIF images are allowed
    at imageFileFilter (/app/server/dist/ts-common/image-upload.js:26:8)
    at wrappedFileFilter (node_modules/multer/index.js:134:7)
```

When this error occurred, users received no feedback - the upload simply failed without any visible error message.

---

## Changes Made

### 1. Server-Side: Proper Error Handling in Multer Middleware

**Files Updated:**
- `server/src/routes/v2/products/images/uploadImages/handler.ts`
- `server/src/routes/v2/blog.ts` (2 endpoints)

**What Changed:**

Previously, multer errors were silently dropped because the middleware directly called the route handler without error handling:

```typescript
// BEFORE (no error handling)
router.post(
  '/:id/images/upload',
  verifyAuthToken,
  requireRole('admin'),
  upload.array('images'),  // Errors here were silently swallowed
  async (req, res) => { ... }
);
```

**After:** Wrapped middleware with proper error handling:

```typescript
// AFTER (errors caught and returned to client)
router.post(
  '/:id/images/upload',
  verifyAuthToken,
  requireRole('admin'),
  (req, res, next) => {
    upload.array('images')(req, res, (err) => {
      if (err) {
        console.error(`Image upload filter error:`, err);
        const errorMessage = err.message || 'Image upload failed';
        // Return 400 Bad Request with user-friendly error
        res.status(400).json({ error: errorMessage });
        return;
      }
      next();
    });
  },
  async (req, res) => { ... }
);
```

**Endpoints Fixed:**
- `POST /api/v2/products/{id}/images/upload` - Product image uploads
- `POST /api/v2/blog/posts` - Blog post creation with images
- `POST /api/v2/blog/posts/{id}/images/upload` - Blog post image uploads

**Benefits:**
- Validation errors are now returned as HTTP 400 (Bad Request)
- Error message matches what multer validates: "Only JPG, PNG, WEBP or GIF images are allowed"
- Errors are logged to server console for debugging
- Client receives structured JSON response with `{ error: "..." }`

---

### 2. Client-Side: User-Friendly Error Display

#### Product Image Upload (`client/src/features/admin_tools/productManagement/createProduct.tsx`)

Already had proper error handling in place:
- Validates images before upload using `validateProductImages()`
- Displays error message with `role="alert"` for accessibility
- Clears error on successful selection

#### Blog Post Image Upload (`client/src/features/blog/page.tsx`)

**New Features Added:**

1. **Client-side validation** (before upload):
   ```typescript
   const ALLOWED_IMAGE_TYPES: Record<string, string[]> = {
     'image/jpeg': ['.jpg', '.jpeg'],
     'image/png': ['.png'],
     'image/webp': ['.webp'],
     'image/gif': ['.gif'],
   };

   const BLOG_IMAGE_LIMITS = {
     fileSize: 5 * 1024 * 1024,  // 5 MB
     files: 10,                   // 10 image max
   };

   function validateBlogImages(files: File[]): string {
     // Checks:
     // - File count ≤ 10
     // - File size ≤ 5 MB each
     // - File type is JPG, PNG, WEBP, or GIF
   }
   ```

2. **Error state tracking:**
   ```typescript
   const [imageError, setImageError] = useState<string | null>(null);
   ```

3. **Validation on file selection:**
   ```typescript
   onChange={(event) => {
     const nextFiles = Array.from(event.target.files || []);
     setImageError(null);  // Clear previous errors
     
     // Validate before accepting
     const validationError = validateBlogImages([...selectedImages, ...nextFiles]);
     if (validationError) {
       setImageError(validationError);  // Show error
       event.target.value = '';         // Don't add files
       return;
     }
     
     setSelectedImages((current) => [...current, ...nextFiles]);
   }}
   ```

4. **User-friendly error display:**
   ```typescript
   {imageError && (
     <Text id="blog-image-error" role="alert" color="status-critical" size="small">
       {imageError}
     </Text>
   )}
   ```

5. **Individual image removal:**
   ```typescript
   <button
     type="button"
     onClick={() => {
       setSelectedImages((current) =>
         current.filter((_, i) => i !== index)
       );
       setImageError(null);  // Clear error when removing
     }}
     aria-label={`Remove ${image.name}`}
   >
     ✕
   </button>
   ```

6. **Accessibility features:**
   - `aria-describedby` connects input to error message
   - `aria-invalid` indicates validation error state
   - `role="alert"` announces error to screen readers
   - `aria-label` on remove button for keyboard users

---

## Error Messages Users Will See

### File Format Invalid
```
Only JPG, PNG, WEBP or GIF images are allowed.
```

### File Size Too Large
```
Each image must be no larger than 5 MB.
```

### Too Many Files
```
Choose no more than 10 images.
```

### Server-Side Upload Failure
```
Only JPG, PNG, WEBP or GIF images are allowed
```
(This now comes from server validation if file somehow passes client validation)

---

## Validation Rules

| Aspect | Limit | Error Message |
|--------|-------|---------------|
| **File Count** | Max 10 | "Choose no more than 10 images." |
| **File Size** | Max 5 MB | "Each image must be no larger than 5 MB." |
| **File Type** | JPG, PNG, WEBP, GIF | "Only JPG, PNG, WEBP or GIF images are allowed." |

---

## Technical Details

### Multer Configuration
```typescript
// server/src/ts-common/image-upload.ts
export const IMAGE_UPLOAD_LIMITS = {
  fileSize: 5 * 1024 * 1024,  // 5 MB
  files: 10,
};

export function imageFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ALLOWED_IMAGE_TYPES[file.mimetype];

  if (allowedExtensions && allowedExtensions.includes(extension)) {
    cb(null, true);
    return;
  }

  cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed'));
}
```

### Express Error Handling Pattern
```typescript
router.post('/endpoint', middleware1, middleware2, (req, res, next) => {
  multipartUpload(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    next();
  });
}, routeHandler);
```

This pattern allows Express middleware errors to be caught and formatted before passing to the route handler.

---

## User Flow (Blog Post Example)

### Scenario 1: User Selects Invalid File Format

```
User: Selects .txt file
↓
Browser: FileInput onChange triggered
↓
React: validateBlogImages() checks MIME type
↓
Result: Error immediately displayed: "Only JPG, PNG, WEBP or GIF images are allowed."
↓
User: Sees red error text, file not added to list
```

### Scenario 2: User Selects Too Large File

```
User: Selects 10MB image
↓
Browser: FileInput onChange triggered
↓
React: validateBlogImages() checks file.size > 5MB
↓
Result: Error immediately displayed: "Each image must be no larger than 5 MB."
↓
User: Sees red error text, file not added to list
```

### Scenario 3: Server Validation (Edge Case)

If somehow a file bypassed client validation and was uploaded:

```
User: Submits form with malformed image
↓
Server: Multer imageFileFilter rejects file
↓
Error Handler: Catches error, returns HTTP 400
↓
Client: Thunk rejects with error message
↓
React: Error state updated, displayed to user
↓
User: Sees message describing what went wrong
```

---

## Testing Recommendations

### Client-Side Testing
```typescript
// Test invalid file types
const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
expect(validateBlogImages([invalidFile])).toContain('Only JPG, PNG, WEBP');

// Test file size limit
const largeFile = new File(
  [new ArrayBuffer(6 * 1024 * 1024)],
  'large.jpg',
  { type: 'image/jpeg' }
);
expect(validateBlogImages([largeFile])).toContain('no larger than 5 MB');

// Test file count limit
const files = Array.from({ length: 11 }, (_, i) =>
  new File(['test'], `image${i}.jpg`, { type: 'image/jpeg' })
);
expect(validateBlogImages(files)).toContain('no more than 10 images');
```

### Server-Side Testing
```bash
# Test with invalid format
curl -X POST http://localhost:5000/api/v2/products/1/images/upload \
  -H "Authorization: Bearer <token>" \
  -F "images=@test.txt"

# Expected response:
# HTTP 400
# { "error": "Only JPG, PNG, WEBP or GIF images are allowed" }
```

---

## Impact on Other Features

- **Product creation:** Already uses similar validation
- **Product updates:** Already uses similar validation
- **Blog post creation:** Now has validation before upload
- **Blog post image addition:** Now has validation before upload

All endpoints consistently validate image formats and sizes.

---

## Related Files

- `server/src/ts-common/image-upload.ts` - Multer filter and limits
- `server/src/routes/v2/products/images/uploadImages/handler.ts` - Product upload
- `server/src/routes/v2/blog.ts` - Blog post and image uploads
- `client/src/features/admin_tools/productManagement/imageValidation.ts` - Product validation
- `client/src/features/blog/page.tsx` - Blog upload and validation

---

## Future Improvements

1. **Image Preview with Validation** - Show thumbnails of selected images
2. **Batch Error Reporting** - If multiple files fail, show which ones
3. **Image Optimization** - Auto-compress images before upload
4. **Progress Indicators** - Show upload progress for large files
5. **Retry Logic** - Auto-retry failed uploads

---

**Status:** Complete and deployed  
**Last Updated:** 2026-12-08

# Image Upload Error Handling Improvements

**Issue:** Image upload validation errors (invalid format, file size, count) were not being displayed to users, resulting in silent failures and poor UX.

**Error Example:**
```
Error: Only JPG, PNG, WEBP or GIF images are allowed
    at imageFileFilter (/app/server/dist/ts-common/image-upload.js:26:8)
    at wrappedFileFilter (node_modules/multer/index.js:134:7)
```

When this error occurred, users received no feedback - the upload simply failed without any visible error message.

---

## Changes Made

### 1. Server-Side: Proper Error Handling in Multer Middleware

**Files Updated:**
- `server/src/routes/v2/products/images/uploadImages/handler.ts`
- `server/src/routes/v2/blog.ts` (2 endpoints)

**What Changed:**

Previously, multer errors were silently dropped because the middleware directly called the route handler without error handling:

```typescript
// BEFORE (no error handling)
router.post(
  '/:id/images/upload',
  verifyAuthToken,
  requireRole('admin'),
  upload.array('images'),  // Errors here were silently swallowed
  async (req, res) => { ... }
);
```

**After:** Wrapped middleware with proper error handling:

```typescript
// AFTER (errors caught and returned to client)
router.post(
  '/:id/images/upload',
  verifyAuthToken,
  requireRole('admin'),
  (req, res, next) => {
    upload.array('images')(req, res, (err) => {
      if (err) {
        console.error(`Image upload filter error:`, err);
        const errorMessage = err.message || 'Image upload failed';
        // Return 400 Bad Request with user-friendly error
        res.status(400).json({ error: errorMessage });
        return;
      }
      next();
    });
  },
  async (req, res) => { ... }
);
```

**Endpoints Fixed:**
- `POST /api/v2/products/{id}/images/upload` - Product image uploads
- `POST /api/v2/blog/posts` - Blog post creation with images
- `POST /api/v2/blog/posts/{id}/images/upload` - Blog post image uploads

**Benefits:**
- Validation errors are now returned as HTTP 400 (Bad Request)
- Error message matches what multer validates: "Only JPG, PNG, WEBP or GIF images are allowed"
- Errors are logged to server console for debugging
- Client receives structured JSON response with `{ error: "..." }`

---

### 2. Client-Side: User-Friendly Error Display

#### Product Image Upload (`client/src/features/admin_tools/productManagement/createProduct.tsx`)

Already had proper error handling in place:
- Validates images before upload using `validateProductImages()`
- Displays error message with `role="alert"` for accessibility
- Clears error on successful selection

#### Blog Post Image Upload (`client/src/features/blog/page.tsx`)

**New Features Added:**

1. **Client-side validation** (before upload):
   ```typescript
   const ALLOWED_IMAGE_TYPES: Record<string, string[]> = {
     'image/jpeg': ['.jpg', '.jpeg'],
     'image/png': ['.png'],
     'image/webp': ['.webp'],
     'image/gif': ['.gif'],
   };

   const BLOG_IMAGE_LIMITS = {
     fileSize: 5 * 1024 * 1024,  // 5 MB
     files: 10,                   // 10 image max
   };

   function validateBlogImages(files: File[]): string {
     // Checks:
     // - File count ≤ 10
     // - File size ≤ 5 MB each
     // - File type is JPG, PNG, WEBP, or GIF
   }
   ```

2. **Error state tracking:**
   ```typescript
   const [imageError, setImageError] = useState<string | null>(null);
   ```

3. **Validation on file selection:**
   ```typescript
   onChange={(event) => {
     const nextFiles = Array.from(event.target.files || []);
     setImageError(null);  // Clear previous errors
     
     // Validate before accepting
     const validationError = validateBlogImages([...selectedImages, ...nextFiles]);
     if (validationError) {
       setImageError(validationError);  // Show error
       event.target.value = '';         // Don't add files
       return;
     }
     
     setSelectedImages((current) => [...current, ...nextFiles]);
   }}
   ```

4. **User-friendly error display:**
   ```typescript
   {imageError && (
     <Text id="blog-image-error" role="alert" color="status-critical" size="small">
       {imageError}
     </Text>
   )}
   ```

5. **Individual image removal:**
   ```typescript
   <button
     type="button"
     onClick={() => {
       setSelectedImages((current) =>
         current.filter((_, i) => i !== index)
       );
       setImageError(null);  // Clear error when removing
     }}
     aria-label={`Remove ${image.name}`}
   >
     ✕
   </button>
   ```

6. **Accessibility features:**
   - `aria-describedby` connects input to error message
   - `aria-invalid` indicates validation error state
   - `role="alert"` announces error to screen readers
   - `aria-label` on remove button for keyboard users

---

## Error Messages Users Will See

### File Format Invalid
```
Only JPG, PNG, WEBP or GIF images are allowed.
```

### File Size Too Large
```
Each image must be no larger than 5 MB.
```

### Too Many Files
```
Choose no more than 10 images.
```

### Server-Side Upload Failure
```
Only JPG, PNG, WEBP or GIF images are allowed
```
(This now comes from server validation if file somehow passes client validation)

---

## Validation Rules

| Aspect | Limit | Error Message |
|--------|-------|---------------|
| **File Count** | Max 10 | "Choose no more than 10 images." |
| **File Size** | Max 5 MB | "Each image must be no larger than 5 MB." |
| **File Type** | JPG, PNG, WEBP, GIF | "Only JPG, PNG, WEBP or GIF images are allowed." |

---

## Technical Details

### Multer Configuration
```typescript
// server/src/ts-common/image-upload.ts
export const IMAGE_UPLOAD_LIMITS = {
  fileSize: 5 * 1024 * 1024,  // 5 MB
  files: 10,
};

export function imageFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ALLOWED_IMAGE_TYPES[file.mimetype];

  if (allowedExtensions && allowedExtensions.includes(extension)) {
    cb(null, true);
    return;
  }

  cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed'));
}
```

### Express Error Handling Pattern
```typescript
router.post('/endpoint', middleware1, middleware2, (req, res, next) => {
  multipartUpload(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    next();
  });
}, routeHandler);
```

This pattern allows Express middleware errors to be caught and formatted before passing to the route handler.

---

## User Flow (Blog Post Example)

### Scenario 1: User Selects Invalid File Format

```
User: Selects .txt file
↓
Browser: FileInput onChange triggered
↓
React: validateBlogImages() checks MIME type
↓
Result: Error immediately displayed: "Only JPG, PNG, WEBP or GIF images are allowed."
↓
User: Sees red error text, file not added to list
```

### Scenario 2: User Selects Too Large File

```
User: Selects 10MB image
↓
Browser: FileInput onChange triggered
↓
React: validateBlogImages() checks file.size > 5MB
↓
Result: Error immediately displayed: "Each image must be no larger than 5 MB."
↓
User: Sees red error text, file not added to list
```

### Scenario 3: Server Validation (Edge Case)

If somehow a file bypassed client validation and was uploaded:

```
User: Submits form with malformed image
↓
Server: Multer imageFileFilter rejects file
↓
Error Handler: Catches error, returns HTTP 400
↓
Client: Thunk rejects with error message
↓
React: Error state updated, displayed to user
↓
User: Sees message describing what went wrong
```

---

## Testing Recommendations

### Client-Side Testing
```typescript
// Test invalid file types
const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
expect(validateBlogImages([invalidFile])).toContain('Only JPG, PNG, WEBP');

// Test file size limit
const largeFile = new File(
  [new ArrayBuffer(6 * 1024 * 1024)],
  'large.jpg',
  { type: 'image/jpeg' }
);
expect(validateBlogImages([largeFile])).toContain('no larger than 5 MB');

// Test file count limit
const files = Array.from({ length: 11 }, (_, i) =>
  new File(['test'], `image${i}.jpg`, { type: 'image/jpeg' })
);
expect(validateBlogImages(files)).toContain('no more than 10 images');
```

### Server-Side Testing
```bash
# Test with invalid format
curl -X POST http://localhost:5000/api/v2/products/1/images/upload \
  -H "Authorization: Bearer <token>" \
  -F "images=@test.txt"

# Expected response:
# HTTP 400
# { "error": "Only JPG, PNG, WEBP or GIF images are allowed" }
```

---

## Impact on Other Features

- **Product creation:** Already uses similar validation
- **Product updates:** Already uses similar validation
- **Blog post creation:** Now has validation before upload
- **Blog post image addition:** Now has validation before upload

All endpoints consistently validate image formats and sizes.

---

## Related Files

- `server/src/ts-common/image-upload.ts` - Multer filter and limits
- `server/src/routes/v2/products/images/uploadImages/handler.ts` - Product upload
- `server/src/routes/v2/blog.ts` - Blog post and image uploads
- `client/src/features/admin_tools/productManagement/imageValidation.ts` - Product validation
- `client/src/features/blog/page.tsx` - Blog upload and validation

---

## Future Improvements

1. **Image Preview with Validation** - Show thumbnails of selected images
2. **Batch Error Reporting** - If multiple files fail, show which ones
3. **Image Optimization** - Auto-compress images before upload
4. **Progress Indicators** - Show upload progress for large files
5. **Retry Logic** - Auto-retry failed uploads

---

**Status:** Complete and deployed  
**Last Updated:** 2026-12-08
