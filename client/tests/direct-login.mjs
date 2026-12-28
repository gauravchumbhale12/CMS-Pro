import test from "node:test";
import assert from "node:assert/strict";
import {directEmail,validDirectPassword,directSessionAllowed} from "../src/firebase/directLogin.js";
import {sessionAllowed} from "../server/pin-auth.mjs";
test("direct login uses one stable private-domain alias, six digits including leading zeros",async()=>{
 assert.equal(await directEmail(" Gaurav "),await directEmail("gaurav"));
 assert.notEqual(await directEmail("gaurav"),await directEmail("vivek"));
 assert.match(await directEmail("a".repeat(40)),/^cms-[a-f0-9]{48}@cms-pro\.invalid$/);
 await assert.rejects(directEmail("hello@example.com"));
 assert(validDirectPassword("012345"));
 for(const v of ["1234","1234567","12a456",123456])assert(!validDirectPassword(v));
});
test("native session is UID, provider and reset-cutoff bound; migrated legacy tokens rejected",()=>{
 const p={role:"Admin",directUid:"d",directAfter:100,pinVersion:"v2"};
 assert(directSessionAllowed(p,"d","password",100));
 assert(!directSessionAllowed(p,"d","password",99));
 assert(!directSessionAllowed(p,"old","password",101));
 assert(!directSessionAllowed(p,"d","custom",101));
 assert(!sessionAllowed(p,{uid:"old",firebase:{sign_in_provider:"custom"},cmsPinVersion:"v2",auth_time:101}));
 assert(sessionAllowed(p,{uid:"d",firebase:{sign_in_provider:"password"},auth_time:101}));
 assert(!sessionAllowed({...p,recoveryUid:"old"},{uid:"old",firebase:{sign_in_provider:"password"},auth_time:101}));
});
test("existing real-email recovery is only allowed for the designated Super Admin UID",()=>{
 const p={role:"Super Admin",directUid:"d",recoveryUid:"g",directAfter:100};
 assert(directSessionAllowed(p,"g","password",50));
 assert(!directSessionAllowed(p,"unlinked","password",100));
 assert(!directSessionAllowed(p,"g","custom",100));
 assert(!directSessionAllowed({...p,role:"Admin"},"g","password",100));
});
