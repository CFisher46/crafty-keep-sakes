# Client-Side Refactoring Analysis
## Applying DRY Principles to Frontend Code

**Analysis Date:** 2025
**Scope:** Client-side API calls, component patterns, and state management (`/client/src`)
**Goal:** Identify opportunities for reusability, eliminate code duplication, and establish consistent patterns

---

## Executive Summary

The client codebase exhibits similar code duplication and architectural inconsistencies found in the server-side code. The analysis identifies **5 key opportunity areas** to improve reusability and reduce code bloat:

1. **Scattered fetch implementations** - Inconsistent API call patterns across components and thunks
2. **Repeated error handling** - Similar try/catch blocks with inconsistent error reporting
3. **Redux thunks duplication** - Boilerplate repetition across multiple thunk files
4. **Component-level API calls** - Direct fetch calls mixed with Redux, creating inconsistent patterns
5. **Type inconsistencies** - Multiple definitions of similar types across features

---

## 1. API Call Pattern Duplication

### Current State - Scattered Implementation

**Problem:** Fetch calls are inconsistent across the codebase:

- **Redux Thunks** (`store/*/thunks.ts`): ~40+ fetch implementations
  - Each follows similar pattern but with variations
  - Mix of `rejectWithValue`, direct throws, and custom error handling
  - Inconsistent error message formatting

- **Component-level calls** (`features/*/page.tsx`, `features/*/api.ts`):
  - `notifications/api.ts`: 4 async functions with inline fetch
  - `blog/page.tsx`: 4 inline fetch calls within component
  - `contact/page.tsx`: Direct fetch in form handler
  - `products/view-details/product-reviews.tsx`: Fetch within component logic

- **Headers & Credentials**: Inconsistent approach
  ```typescript
  // Some calls
  credentials: 'include'
  
  // Some don't specify
  // No headers for JSON unless explicitly set
  ```

### Impact
- **Code Duplication:** 68+ fetch implementations across 28 files
- **Maintenance Burden:** Changing API calling conventions requires updates everywhere
- **Error Consistency:** No unified error handling strategy
- **Testing:** Difficult to mock API calls consistently

### Opportunity A: Create a Reusable HTTP Client Abstraction

**Proposed Structure:**
```
client/src/api/
├── httpClient.ts              // Core HTTP abstraction layer
├── endpoints/
│   ├── auth.ts               // Auth-specific endpoints
│   ├── basket.ts             // Basket-specific endpoints
│   ├── products.ts           // Products-specific endpoints
│   ├── blog.ts               // Blog-specific endpoints
│   ├── notifications.ts      // Notifications-specific endpoints
│   ├── reviews.ts            // Reviews-specific endpoints
│   └── [other domains].ts    // Other endpoint groups
└── types.ts                  // HTTP client types
```

**Benefits:**
- Single source of truth for API communication
- Consistent error handling across app
- Automatic request/response logging
- Easier to add middleware (auth retry, rate limiting)
- Testable in isolation

**Example Implementation Pattern:**
```typescript
// httpClient.ts
type RequestConfig = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  status: number;
};

export async function apiRequest<T>(
  domain: ApiDomain,
  endpoint: string,
  config?: RequestConfig
): Promise<ApiResponse<T>> {
  // Centralized: auth handling, error formatting, logging
}

// endpoints/basket.ts
export const basket = {
  fetch: () => apiRequest<BasketResponse>('basket', ''),
  addItem: (item: BasketItem) => 
    apiRequest('basket', '/items', { method: 'POST', body: item }),
  removeItem: (productId: number) =>
    apiRequest('basket', `/items/${productId}`, { method: 'DELETE' }),
};

// In Redux thunk:
const response = await basket.fetch();
if (!response.success) {
  return rejectWithValue(response.error);
}
```

---

## 2. Redux Thunk Boilerplate & Error Handling

### Current State - Repetitive Pattern

**Problem:** Each thunk follows nearly identical pattern with variations:

```typescript
// basketThunks.ts - 11 thunks, all similar
export const fetchBasket = createAsyncThunk(
  'basket/fetchBasket',
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch(buildApiUrl('basket'), {
        credentials: 'include',
      });
      
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        return rejectWithValue(payload.error || 'Failed to load basket');
      }
      
      return await response.json() as BasketResponse;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Network error');
    }
  }
);

// Same pattern repeated 10 more times with minor variations...
```

**Files with high thunk duplication:**
- `store/basket/basketThunks.ts`: 11 thunks
- `store/users/usersThunks.ts`: 8+ thunks
- `store/products/productsThunks.ts`: 6+ thunks
- `store/reviews/reviewThunks.ts`: 4+ thunks
- `store/audits/auditThunks.ts`: 2 thunks
- Similar patterns in `store/auth`, `store/verification`

### Impact
- **Lines of Code:** Estimated 300+ lines of redundant thunk boilerplate
- **Testing:** Each thunk needs similar test setup
- **Maintenance:** Bug fixes require updates across multiple files

### Opportunity B: Create Thunk Factory Utilities

**Proposed Structure:**
```typescript
// store/utils/thunkFactory.ts
type ThunkOptions = {
  apiCall: () => Promise<Response>;
  domain: string;
  action: string;
  errorMessage?: string;
};

export function createSimpleAsyncThunk<T>(
  options: ThunkOptions
): AsyncThunk<T, void, AsyncThunkConfig> {
  return createAsyncThunk<T, void, AsyncThunkConfig>(
    `${options.domain}/${options.action}`,
    async (_, { rejectWithValue }) => {
      try {
        const response = await options.apiCall();
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          return rejectWithValue(
            payload.error || options.errorMessage || 'Request failed'
          );
        }
        return await response.json();
      } catch (error: any) {
        return rejectWithValue(error.message || 'Network error');
      }
    }
  );
}

export function createPayloadAsyncThunk<P, T>(
  options: ThunkOptions & {
    payloadToCall: (payload: P) => () => Promise<Response>;
  }
): AsyncThunk<T, P, AsyncThunkConfig> {
  // Similar pattern for thunks that accept parameters
}
```

**Usage:**
```typescript
// basketThunks.ts - Reduced from 60 lines to 15
export const fetchBasket = createSimpleAsyncThunk<BasketResponse>({
  domain: 'basket',
  action: 'fetchBasket',
  apiCall: () => fetch(buildApiUrl('basket'), { credentials: 'include' }),
  errorMessage: 'Failed to load basket',
});

export const addBasketItem = createPayloadAsyncThunk<BasketItemPayload, AddItemResponse>({
  domain: 'basket',
  action: 'addBasketItem',
  payloadToCall: (item) => () =>
    fetch(buildApiUrl('basket', '/items'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    }),
  errorMessage: 'Failed to add item to basket',
});
```

**Benefits:**
- Reduces boilerplate by ~80% per thunk file
- Consistent error handling across all thunks
- Easier to add logging, tracing, or retry logic
- Smaller testing surface

---

## 3. Component-Level API Calls & State Management Inconsistency

### Current State - Mixed Approaches

**Problem:** Some features use Redux, others use local state with direct fetch:

| Feature | Approach | Duplication |
|---------|----------|-------------|
| Basket | Redux Thunks | ✓ Centralized |
| Products | Redux Thunks | ✓ Centralized |
| Auth | Redux Thunks | ✓ Centralized |
| Notifications | Direct fetch (api.ts) | Local state management |
| Blog | Inline fetch in page | Mixed with local state |
| Contact | Direct fetch in form | Form-level error handling |
| Product Reviews | Inline fetch in component | Component-level state |

**Files with mixed patterns:**
- `features/notifications/api.ts`: 4 async functions (not in Redux)
- `features/blog/page.tsx`: 4 inline fetch calls + local state
- `features/contact/page.tsx`: Direct fetch + local form state
- `features/products/view-details/product-reviews.tsx`: Component fetch + state

### Impact
- **Inconsistency:** Different state management strategies for similar operations
- **Duplication:** Notifications could use Redux thunks like basket/products
- **Testing:** Different testing patterns for different features
- **Performance:** No centralized caching or request deduplication

### Opportunity C: Standardize on Redux or Feature-Level API Hooks

**Two Approaches:**

**Option 1: Move All to Redux (Most Consistent)**
```typescript
// store/notifications/notificationsThunks.ts
export const fetchNotifications = createSimpleAsyncThunk<AppNotification[]>({
  domain: 'notifications',
  action: 'fetch',
  apiCall: () => fetch(buildApiUrl('notifications'), { credentials: 'include' }),
});

// store/blog/blogThunks.ts
export const fetchBlogPosts = createSimpleAsyncThunk<BlogPost[]>({
  domain: 'blog',
  action: 'fetchPosts',
  apiCall: () => fetch(buildApiUrl('blog', '/posts'), { credentials: 'include' }),
});
```

**Option 2: Create Reusable API Hooks (React Query Pattern)**
```typescript
// hooks/useApiQuery.ts
export function useApiQuery<T>(
  domain: ApiDomain,
  endpoint: string,
  options?: { enabled?: boolean; refetchInterval?: number }
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (options?.enabled === false) return;
    
    fetchWithCache<T>(domain, endpoint)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [domain, endpoint]);

  return { data, error, loading, refetch: () => { /* ... */ } };
}

// Usage in components
function NotificationsPage() {
  const { data: notifications, error, loading } = useApiQuery<AppNotification[]>(
    'notifications',
    ''
  );
  // ...
}
```

---

## 4. Type Duplication Across Features

### Current State - Scattered Definitions

**Problem:** Similar types defined multiple times:

```typescript
// Different representations of similar concepts:

// types.ts (global)
type User = { id: number; email: string; name: string; ... }

// store/users/usersSlice.ts (Redux state)
type UserState = { ... }

// features/blog/types.ts
type BlogAuthor = { ... } // Similar to User

// store/basket/basketThunks.ts
type BasketServerItem = { ... }

// Redux slices
type DeliveryTier = ... // Multiple definitions
type Product = ... // Multiple definitions
```

### Impact
- **Maintenance Burden:** Type changes require updates in multiple places
- **Confusion:** Which type definition is canonical?
- **Testing:** Need to maintain type consistency across definitions

### Opportunity D: Centralize Type Definitions

**Proposed Structure:**
```typescript
// types/index.ts (export all shared types)
export * from './user.types';
export * from './product.types';
export * from './basket.types';
export * from './blog.types';
export * from './common.types';

// types/user.types.ts
export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export type UserFilters = { role?: UserRole; status?: UserStatus };

// types/basket.types.ts
export interface BasketItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
}

// redux/users/usersSlice.ts (import from types)
import { User, UserFilters } from '../../types';

type UsersState = {
  items: User[];
  filters: UserFilters;
  loading: boolean;
};
```

**Benefits:**
- Single source of truth for types
- Easier to evolve API contracts
- Better IDE support and autocomplete
- Reduced type-related bugs

---

## 5. Duplicate Component Logic & Utilities

### Current State - Repeated Patterns

**Problem:** Similar logic implemented multiple times in components:

**Error Handling in Components:**
```typescript
// 7+ similar implementations
const [error, setError] = useState<string | null>(null);

try {
  // ... operation
} catch (error) {
  setError(err instanceof Error ? err.message : 'Operation failed');
}
```

**Form Validation:**
- `contact/page.tsx`: 150+ lines of validation logic
- `login/register.tsx`: Similar validation patterns
- Could be extracted to shared validators

**Loading States:**
- Inconsistent `loading`, `sending`, `inFlight` state naming
- No standardized loading UI patterns

**Comment/Reaction Submission:**
- `blog/page.tsx`: Multiple similar async operations with state

### Impact
- **Maintainability:** Validation logic scattered
- **Consistency:** No standard patterns for forms, error handling
- **Testing:** Each component needs its own tests for similar logic

### Opportunity E: Create Component Helper Libraries

**Proposed Structure:**
```typescript
// hooks/useAsync.ts
export function useAsync<T>(
  asyncFn: () => Promise<T>,
  dependencies?: unknown[]
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const execute = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await asyncFn();
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An error occurred';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [asyncFn, ...dependencies ?? []]);

  return { data, error, loading, execute };
}

// hooks/useForm.ts
export function useForm<T extends Record<string, any>>(
  initialValues: T,
  onSubmit: (values: T) => Promise<void>
) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});
  const { loading, error, execute } = useAsync(() => onSubmit(values));

  const handleChange = (field: keyof T, value: any) => {
    setValues(prev => ({ ...prev, [field]: value }));
    // Clear error for this field on change
    setErrors(prev => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await execute();
  };

  return { values, errors, handleChange, handleSubmit, loading, error };
}

// validators/formValidators.ts
export const validators = {
  name: (value: string) => {
    if (!value.trim() || value.length > 120) {
      return 'Invalid name (up to 120 characters)';
    }
    if (Array.from(value).some((char) => char.charCodeAt(0) < 32)) {
      return 'Name contains invalid characters';
    }
    return null;
  },
  email: (value: string) => {
    if (value && (!isValidEmail(value) || value.length > 254)) {
      return 'Invalid email address';
    }
    return null;
  },
  telephone: (value: string) => {
    if (value && (!/^[0-9+(). -]+$/.test(value) || value.replace(/\D/g, '').length < 7)) {
      return 'Invalid telephone number';
    }
    return null;
  },
};
```

**Usage:**
```typescript
// features/contact/page.tsx - Reduced from 150 lines to 60
function ContactPage() {
  const form = useForm(initialValues, async (values) => {
    // Validate
    const fieldErrors = {
      name: validators.name(values.name),
      email: validators.email(values.email),
      telephone: validators.telephone(values.telephone),
    };
    if (Object.values(fieldErrors).some(Boolean)) {
      throw new ValidationError(fieldErrors);
    }
    
    // Submit
    const response = await fetch(buildApiUrl('contact'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    // ... handle response
  });

  return (
    <form onSubmit={form.handleSubmit}>
      <TextInput
        value={form.values.name}
        onChange={(e) => form.handleChange('name', e.target.value)}
        error={form.errors.name}
      />
      {/* Simplified! */}
    </form>
  );
}
```

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1)
- [ ] Create `httpClient.ts` abstraction layer
- [ ] Create `thunkFactory.ts` utilities
- [ ] Centralize types in `types/` directory
- [ ] Add tests for new utilities

### Phase 2: Redux Migration (Week 2-3)
- [ ] Refactor `basketThunks.ts` using factory
- [ ] Refactor `usersThunks.ts` using factory
- [ ] Refactor `productsThunks.ts` using factory
- [ ] Update tests to use factory-based approach
- [ ] Move `notifications/api.ts` to Redux thunks
- [ ] Move `blog` API calls to Redux thunks

### Phase 3: Component Helper Libraries (Week 3-4)
- [ ] Create `useAsync` hook
- [ ] Create `useForm` hook
- [ ] Extract form validators to shared module
- [ ] Refactor `contact/page.tsx`
- [ ] Refactor `blog/page.tsx`
- [ ] Refactor `login/register.tsx`

### Phase 4: Testing & Documentation (Week 4-5)
- [ ] Add comprehensive tests for new utilities
- [ ] Add integration tests for API flows
- [ ] Update component documentation
- [ ] Create migration guide for new patterns

---

## Comparison: Server-Side vs Client-Side

| Aspect | Server Issue | Client Issue | Priority |
|--------|-------------|-------------|----------|
| Direct SQL in endpoints | No query isolation | Direct fetch in components | **HIGH** |
| Boilerplate repetition | 300+ lines | 300+ lines thunk code | **HIGH** |
| Type consistency | Inconsistent models | Types across features | **MEDIUM** |
| Error handling | Inconsistent | Try/catch scattered | **HIGH** |
| Testability | Mock DB needed | Fetch mocking needed | **MEDIUM** |
| Code duplication | Query duplication | Logic duplication | **MEDIUM** |

---

## Expected Impact

### Code Reduction
- **Redux Thunks:** 40% reduction (from ~400 lines to ~240)
- **Component-level logic:** 30% reduction through shared hooks
- **Type definitions:** 25% reduction through centralization
- **Overall client/src:** ~15-20% reduction (~200-300 lines)

### Maintenance Improvements
- **API changes:** 1 file update instead of multiple
- **Error handling:** Consistent across all API calls
- **Testing:** Reusable test utilities for API calls
- **Onboarding:** Clear patterns for new developers

### Developer Experience
- Faster feature implementation
- Fewer copy-paste bugs
- Better IDE support through centralized types
- Easier debugging with unified HTTP client

---

## Recommendations for Prioritization

**Start with Opportunity A + B** (HTTP Client + Thunk Factory):
- Highest impact
- Foundational for other improvements
- Enables quick refactoring of other modules

**Then Opportunity C** (Standardize State Management):
- Build on A+B foundation
- Consolidate notifications & blog to Redux
- Establish single pattern for all data fetching

**Then Opportunity E** (Component Helpers):
- Less critical but improves DX
- Can be done incrementally
- Low risk of breaking existing features

**Opportunity D** (Type Centralization):
- Can be done in parallel
- Improves IDE support immediately
- Low effort, high value

---

## Notes

- **React Query Alternative:** Consider React Query/TanStack Query instead of Option 1 or 2 in Opportunity C for caching and request deduplication
- **Error Boundaries:** Add component error boundaries to complement error handling improvements
- **Performance:** Centralized HTTP client enables request batching, deduplication, and caching middleware
- **Testing Strategy:** Create fixtures and mocking utilities for HTTP calls early

---

**Next Steps:**
1. Review this analysis with team
2. Prioritize opportunities based on team bandwidth
3. Create detailed task breakdown for selected opportunity
4. Set up pairing sessions for complex refactoring
