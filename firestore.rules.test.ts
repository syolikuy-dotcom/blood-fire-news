/**
 * Security rules specification test cases for STRIKEPOINT Firestore rules.
 * Run with @firebase/rules-unit-testing against the Firebase Local Emulator:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'Self-admin escalation on create /players/{uid}', path: '/players/u1', payload: { role: 'admin' }, expect: 'PERMISSION_DENIED' },
  { name: 'Privilege escalation on update /players/{uid}', path: '/players/u1', payload: { role: 'admin' }, expect: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on /players/{uid}', path: '/players/u1', payload: { isVerified: true, hack: 1 }, expect: 'PERMISSION_DENIED' },
  { name: 'PII snooping get /players/{otherUid}', path: '/players/u1', actor: 'u2', expect: 'PERMISSION_DENIED' },
  { name: 'Email spoof admin claim (email_verified: false)', path: '/players/u1', actor: 'spoof@saominaja', expect: 'PERMISSION_DENIED' },
  { name: 'Currency overflow attack on /players/{uid}', path: '/players/u1', payload: { gold: 999999999, ruby: 999999999 }, expect: 'PERMISSION_DENIED' },
  { name: 'Document ID poisoning > 128 chars on /redeems', path: '/redeems/' + 'a'.repeat(200), expect: 'PERMISSION_DENIED' },
  { name: 'Non-atomic redeem write without players.lastRedeem batch', path: '/redeems/u1_CODE1', payload: { uid: 'u1', code: 'CODE1' }, expect: 'PERMISSION_DENIED' },
  { name: 'Global chat UID impersonation / forged timestamp', path: '/globalChat/m1', payload: { uid: 'victim', msg: 'hi', t: 0 }, expect: 'PERMISSION_DENIED' },
  { name: 'Friend request spoofing with pre-accepted status', path: '/friendReqs/r1', payload: { from: 'victim', to: 'u2', status: 'accepted' }, expect: 'PERMISSION_DENIED' },
  { name: 'Terminal state re-open on declined friendReq', path: '/friendReqs/r1', payload: { status: 'accepted' }, expect: 'PERMISSION_DENIED' },
  { name: 'Blanket collection list scraping on /players & /friendReqs', path: '/players', expect: 'PERMISSION_DENIED' },
] as const;
