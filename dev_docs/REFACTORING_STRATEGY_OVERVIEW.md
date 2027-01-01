# Refactoring Strategy Overview

## Context

As part of **CKS-2-041 Code Quality Refactor**, we've identified significant opportunities to improve code quality, reduce duplication, and establish consistent patterns across both server-side and client-side codebases. This document outlines the overall strategy and breaks down the work into separate PRs for safe, incremental implementation.

**Foundation Work:** CKS-2-041 established blog code quality improvements and demonstrated the value of consistent patterns.

---

## Two-Track Refactoring Initiative

### Track 1: Server-Side Architecture Refactoring

**Primary Document:** [`HANDLER_ARCHITECTURE_REFACTOR.md`](./HANDLER_ARCHITECTURE_REFACTOR.md)

**Goal:** Separate SQL concerns from HTTP handlers into dedicated, reusable query modules.

**Key Opportunity:** Direct SQL embedded in handler files creates maintenance burden and limits query reusability.

**Current State:**
- SQL has been extracted from the reviewed users, products, reviews, blog,
  payments, authentication, basket, notification, audit, and report handlers.
- Notification service queries are in `server/src/notifications/sql.ts`; payment
  route and service queries are in `server/src/payments/sql/`.
- Contact sends enquiries by email and has no SQL.
- SQL snapshots detect query-text changes; they do not validate SQL syntax or
  replace database integration tests.

**Original Implementation Strategy:** Break into focused PRs by feature/domain;
the remaining extraction was combined into the payments SQL PR.

```
PR-1: Blog SQL Extraction (CKS-2-042)
  └─ Blog route SQL is organized under server/src/routes/v2/blog/sql/
  
PR-2: Payments & Contact SQL Extraction (CKS-2-043)
  └─ Payments: Route and transaction queries are organized under server/src/payments/sql/
  └─ Contact: No SQL to extract
  
PR-3: Notifications & Audit SQL Extraction (CKS-2-044)
  └─ Notifications: Extract notification queries
  └─ Audit: Extract audit log queries
  
PR-4: Reports SQL Extraction & Optimization (CKS-2-045)
  └─ Reports: Extract complex reporting queries
  └─ Add SQL query syntax tests
  
PR-5: Query Testing Infrastructure (CKS-2-046)
  └─ Add query-level tests (verify SQL syntax, expected structure)
  └─ Document testing patterns for future PRs
```

**Expected Outcome:**
- Clearer separation of concerns
- Reusable query functions across endpoints
- Easier to test query logic independently
- Better code organization and navigation

---

### Track 2: Client-Side Code Quality Refactoring

**Primary Document:** [`CLIENT_SIDE_REFACTORING_ANALYSIS.md`](./CLIENT_SIDE_REFACTORING_ANALYSIS.md)

**Goal:** Eliminate API call duplication, standardize state management, and reduce component boilerplate.

**Key Opportunities:**
1. **HTTP Client Abstraction** - Centralize 68+ scattered fetch implementations
2. **Redux Thunk Factory** - Reduce 300+ lines of boilerplate across thunk files
3. **State Management Standardization** - Consolidate mixed Redux/component-level patterns
4. **Type Centralization** - Single source of truth for type definitions
5. **Component Helper Libraries** - Shared validation, form, and async utilities

**Implementation Strategy:** Break into focused PRs by capability

```
PR-1: HTTP Client Abstraction (CKS-2-047)
  └─ Create httpClient.ts abstraction layer
  └─ Create endpoint helpers (basket.ts, products.ts, etc.)
  └─ Add tests for HTTP client
  
PR-2: Redux Thunk Factory (CKS-2-048)
  └─ Create thunkFactory.ts utilities
  └─ Refactor basketThunks.ts using factory (reference implementation)
  └─ Add tests for thunk patterns
  
PR-3: Type Centralization (CKS-2-049)
  └─ Organize types/ directory structure
  └─ Centralize type definitions from across codebase
  └─ Update imports across affected files
  
PR-4: Notifications & Blog Redux Migration (CKS-2-050)
  └─ Move notifications/api.ts to Redux thunks
  └─ Migrate blog API calls to Redux thunks
  └─ Update components to use Redux
  
PR-5: Component Helper Libraries (CKS-2-051)
  └─ Create useAsync, useForm hooks
  └─ Extract form validators to shared module
  └─ Refactor contact/page.tsx as reference implementation
  
PR-6: Thunk Factory Migration (CKS-2-052)
  └─ Migrate remaining thunk files to use factory
  └─ Update existing tests to use factory-based approach
```

**Expected Outcome:**
- 15-20% reduction in client/src code
- Consistent API calling and state management patterns
- Easier to add new features following established patterns
- Better testability and DX

---

## Implementation Timeline

### Phase 1: Foundation (Weeks 1-2)
**Focus:** Critical utilities that enable other work

**Server Track:**
- CKS-2-042: Blog SQL extraction (start here - good foundation)

**Client Track:**
- CKS-2-047: HTTP Client abstraction
- CKS-2-048: Redux Thunk factory
- CKS-2-049: Type centralization

**Rationale:** These are foundational; other PRs build on them.

### Phase 2: Core Migration (Weeks 3-4)
**Focus:** Migrate existing code to new patterns

**Server Track:**
- CKS-2-043: Payments & Contact SQL extraction
- CKS-2-044: Notifications & Audit SQL extraction

**Client Track:**
- CKS-2-050: Notifications & Blog Redux migration
- CKS-2-051: Component helper libraries

### Phase 3: Optimization & Testing (Weeks 5-6)
**Focus:** Add query tests and complete migrations

**Server Track:**
- CKS-2-045: Reports SQL extraction
- CKS-2-046: Query testing infrastructure

**Client Track:**
- CKS-2-052: Thunk factory migration across remaining files

---

## PR Organization Pattern

Each PR should follow this structure:

### PR Title Format
```
CKS-XXXX: [Domain] [Specific Change]

Examples:
- CKS-2-042: Blog SQL Extraction & Handler Refactor
- CKS-2-047: HTTP Client Abstraction Layer
- CKS-2-050: Notifications & Blog Redux Migration
```

### PR Checklist
```markdown
## Changes
- [ ] [List specific changes]

## Type of Change
- [ ] Code refactoring
- [ ] Bug fix
- [ ] New feature

## Why This Change?
[Explain the value/benefit]

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing completed
- [ ] No breaking changes to public APIs

## Related Issues
- Relates to: [CKS-2-041 Code Quality Refactor foundation]
- Part of: [Server/Client refactoring initiative]
```

### Code Review Focus
- **Small, focused scope** - Each PR tackles one specific opportunity
- **Tests included** - New utilities must have test coverage
- **Documentation updated** - Comment on complex changes
- **Migration guide** - For breaking changes, document migration path
- **Backwards compatible** - If possible, maintain compatibility during transition

---

## Success Metrics

### Server-Side Refactoring Targets
- ✅ All endpoints follow "SQL in dedicated file" pattern
- ✅ Query functions are reusable across endpoints
- Query syntax validated against a database where integration tests are available
- ✅ Handler code is focused on HTTP logic

The blog route keeps its HTTP orchestration in `blog.ts` and its SQL constants in
`blog/sql/`, grouped by posts, comments, reactions, and views. Existing query
parameters and route behavior remain unchanged. The SQL snapshot tests detect
any changes to those query strings, but do not validate SQL syntax. Review
intentional query changes before updating snapshots with
`cd server && npm test -- --runInBand src/routes/v2/blog/sql/sql.test.ts --updateSnapshot`.

### Client-Side Refactoring
- ✅ HTTP client abstraction handles all API calls
- ✅ Redux thunks follow consistent factory pattern
- ✅ Type definitions centralized with no duplication
- ✅ Shared component helpers used across features
- ✅ 15-20% reduction in client/src lines of code

---

## Risk Mitigation

### Strategy
1. **Small PRs:** Each PR is independently deployable
2. **Tests First:** New utilities must have comprehensive tests
3. **Gradual Migration:** Old patterns can coexist during transition
4. **Feature Flags:** Use flags if needed for gradual rollout
5. **Documentation:** Update docs before/during changes

### Rollback Plan
- Each PR can be reverted independently
- Keep git history clean for easy bisection
- Maintain backwards compatibility where possible

---

## Dependency Chain

```
Server Track:
CKS-2-042 (Blog SQL)
  └─ CKS-2-043 (Payments/Contact SQL)
  └─ CKS-2-044 (Notifications/Audit SQL)
      └─ CKS-2-045 (Reports SQL)
          └─ CKS-2-046 (Query Testing)

Client Track:
CKS-2-047 (HTTP Client) ─────┐
CKS-2-048 (Thunk Factory) ───┤
CKS-2-049 (Type Centralization) ┐
  └─ CKS-2-050 (Redux Migration) ┤
  └─ CKS-2-051 (Component Helpers)
      └─ CKS-2-052 (Thunk Factory Migration)

Can run in parallel:
- Server Track and Client Track independent
- Within each track: some PRs can overlap if careful
```

---

## Documentation References

### Server-Side
- **[HANDLER_ARCHITECTURE_REFACTOR.md](./HANDLER_ARCHITECTURE_REFACTOR.md)** - Detailed analysis of SQL extraction opportunities
- **[DRY_RESET_REVIEW.md](./DRY_RESET_REVIEW.md)** - Initial code duplication findings

### Client-Side
- **[CLIENT_SIDE_REFACTORING_ANALYSIS.md](./CLIENT_SIDE_REFACTORING_ANALYSIS.md)** - Detailed analysis of client-side opportunities

### Implementation Reference
- **[CKS-2-041 Documentation](./CKS-2-041_COMPLETION_SUMMARY.md)** - Reference implementation patterns from blog refactor

---

## Next Steps

1. **Review this strategy** with team
2. **Prioritize PR order** (recommend starting with server-side CKS-2-042)
3. **Create detailed task** for first PR
4. **Set up testing infrastructure** for query tests
5. **Begin CKS-2-042 implementation**

---

**Last Updated:** 2026-12-08  
**Status:** Ready for implementation planning
