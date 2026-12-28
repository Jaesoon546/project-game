// 사용법: node deploy.mjs [Firebase 프로젝트 ID]   (먼저 npx firebase-tools@16.0.1 login)
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(dirname(fileURLToPath(import.meta.url)));
const project = process.argv[2] || 'minigame-1593f';
if (!/^[a-z0-9-]+$/.test(project)) throw new Error('프로젝트 ID가 올바르지 않습니다.');
const fb = (args, quiet) => execSync(`npx -y firebase-tools@16.0.1 ${args} --project ${project}`, { stdio: ['inherit', quiet ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8' });

fb('deploy --only auth,firestore');                       // 웹 앱, 익명 로그인, 저장소(서울), 규칙
const out = fb('apps:sdkconfig WEB --json', true);        // 공개용 설정값(비밀 아님)
const c = JSON.parse(out.slice(out.indexOf('{'))).result.sdkConfig;
if (!c?.apiKey || !c?.projectId) throw new Error('웹 앱 설정을 읽지 못했습니다.');
writeFileSync('public/config.json', JSON.stringify({ apiKey: c.apiKey, projectId: c.projectId }));
fb('deploy --only hosting');
