'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const out = path.resolve(__dirname, '../dist/helper');
fs.mkdirSync(out, { recursive: true });
execFileSync(compiler, [
  '/nologo', '/target:winexe', '/optimize+', '/reference:System.Windows.Forms.dll',
  '/out:' + path.join(out, 'ClipBoardPrime.Update.exe'), path.join(__dirname, 'UpdateHelper.cs'),
], { windowsHide: true, stdio: 'inherit' });
