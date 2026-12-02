import assert from 'node:assert/strict';
import {isCompanyManagerEmail} from '../managerEmail.js';
const valid=['phupt2.st@youngonevn.com','  PHUPT2.ST@YOUNGONEVN.COM  ','a@youngonevn.com','a+b@youngonevn.com','a'.repeat(64)+'@youngonevn.com'];
const invalid=[null,'',' ','a@gmail.com','a@youngonevn.com.evil.org','a@sub.youngonevn.com','a@youngonevn.co','a@@youngonevn.com','@youngonevn.com','a b@youngonevn.com','a..b@youngonevn.com','.a@youngonevn.com','a.@youngonevn.com','a'.repeat(65)+'@youngonevn.com','a@youngonevn.com\nspam'];
for(const x of valid)assert.equal(isCompanyManagerEmail(x),true,x);
for(const x of invalid)assert.equal(isCompanyManagerEmail(x),false,x);
console.log(`${valid.length+invalid.length} frontend email format assertions PASS`);
