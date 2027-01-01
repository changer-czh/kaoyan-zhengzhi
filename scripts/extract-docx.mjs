/**
 * 辅助工具：从 .docx 文件中快速抽取段落文字（用于后续更新新题库草稿）。
 * 用法：node scripts/extract-docx.mjs "基础预习/新文件.docx"
 *
 * 说明：.docx 本质为 zip 压缩包，脚本调用系统 PowerShell Expand-Archive 解压
 * word/document.xml 并提取全部段落文本，无需额外第三方依赖。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const target = process.argv[2];
if (!target) {
  console.error('请提供 .docx 文件路径，例如：node scripts/extract-docx.mjs "基础预习/马原过关001：马克思主义三个基本组成部分.docx"');
  process.exit(1);
}

const absPath = path.resolve(target);
if (!fs.existsSync(absPath)) {
  console.error(`文件不存在：${absPath}`);
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docx-extract-'));
try {
  const zipPath = path.join(tmpDir, 'source.zip');
  fs.copyFileSync(absPath, zipPath);
  const outDir = path.join(tmpDir, 'unzipped');

  execFileSync(
    'powershell',
    ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${outDir.replace(/'/g, "''")}' -Force`],
    { stdio: 'pipe' }
  );

  const xmlPath = path.join(outDir, 'word', 'document.xml');
  if (!fs.existsSync(xmlPath)) {
    throw new Error('未找到 word/document.xml');
  }
  const xml = fs.readFileSync(xmlPath, 'utf8');
  const paragraphs = xml
    .split(/<\/w:p>/)
    .map((block) =>
      Array.from(block.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g))
        .map((m) => m[1])
        .join('')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim()
    )
    .filter(Boolean);

  console.log(paragraphs.join('\n'));
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
