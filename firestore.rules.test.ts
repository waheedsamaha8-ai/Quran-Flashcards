/**
 * Security Specification Verification Matrix for /users/{userId} Firestore Rules.
 * Documents the 12 adversarial payloads ("Dirty Dozen") that MUST be rejected with PERMISSION_DENIED.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedByGate: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    operation: 'get',
    path: '/users/userA',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'isSignedIn() && isOwner(userId)',
  },
  {
    id: 2,
    name: 'Cross-User Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'isOwner(userId)',
  },
  {
    id: 3,
    name: 'Collection List Scrape',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'allow list: if false',
  },
  {
    id: 4,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'isVerifiedUser()',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'data.keys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { isVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'incoming().diff(existing()).affectedKeys().hasOnly([...])',
  },
  {
    id: 8,
    name: 'Immutable ownerId/createdAt Mutation',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userC', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { updatedAt: '2025-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'incoming().updatedAt == request.time',
  },
  {
    id: 10,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/bad$id..123',
    auth: { uid: 'bad$id..123', email_verified: true },
    payload: { ownerId: 'bad$id..123' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'isValidId(userId)',
  },
  {
    id: 11,
    name: 'Value Poisoning Oversized String',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { displayName: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'data.displayName.size() <= 120',
  },
  {
    id: 12,
    name: 'Out-of-Range Numeric / Invalid Theme Enum',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { dailyGoal: 99999, theme: 'hacked' },
    expected: 'PERMISSION_DENIED',
    enforcedByGate: 'data.dailyGoal >= 1 && data.dailyGoal <= 500 && isValidTheme(data.theme)',
  },
];
