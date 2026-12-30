import {test} from 'node:test';import assert from 'node:assert/strict';
import {classifyDriveLoginIssue,driveLoginIssueMessage,driveLoginExternalLink} from '../src/drive-login-help.ts';
test('popup, unregistered origin and embedded browser have distinct, actionable messages',()=>{
 for(const [code,issue,match] of [['popup_failed_to_open','popup',/Safari/],['origin_mismatch','origin',/JavaScript 來源/],['disallowed_useragent','embedded',/內嵌瀏覽器/],['access_denied','cancelled',/取消/],['unknown','unknown',/錯誤代碼/]]){assert.equal(classifyDriveLoginIssue(code),issue);assert.match(driveLoginIssueMessage(issue),match);}
 assert.equal(driveLoginExternalLink('https://example.test/ro-simulator/?page=card-loadout&state=private#gear-vit=abc'),'https://example.test/ro-simulator/?page=card-loadout');
 assert.equal(driveLoginExternalLink('javascript:alert(1)'),null);
});
