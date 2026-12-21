import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { listCsvFiles, profileCsvFile } from './profile-files';
import { analyseRelationships } from './relationships';
import { runSqlAudit } from './sql-audit';

async function main(): Promise<void> {
    const repoRoot = path.resolve(__dirname, '../../..');
    loadEnv({ path: path.join(repoRoot, '.env') });
    loadEnv({ path: path.join(repoRoot, 'apps/api/.env') });

    const rawDir = path.join(repoRoot, 'data/raw/olist');
    const outputDir = path.join(repoRoot, 'docs/database');
    await mkdir(outputDir, { recursive: true });

    const csvFiles = await listCsvFiles(rawDir);
    if (csvFiles.length !== 9) {
        throw new Error(`Expected 9 CSV files in ${rawDir}, found ${csvFiles.length}.`);
    }

    const fileProfiles = [];
    for (const fileName of csvFiles) {
        const profile = await profileCsvFile(path.join(rawDir, fileName));
        fileProfiles.push(profile);
        console.log(
            `${profile.fileName}: ${profile.recordCount} records, ${profile.columnCount} columns`,
        );
    }

    const relationships = await analyseRelationships(rawDir);
    const databaseUrl = process.env.DATABASE_URL;
    const sqlAudit = databaseUrl ? await runSqlAudit(rawDir, databaseUrl) : { skipped: true };

    const summary = {
        generatedAt: new Date().toISOString(),
        rawDirectory: 'data/raw/olist',
        fileCount: fileProfiles.length,
        files: fileProfiles,
        relationships,
        sqlAudit,
    };

    const outputPath = path.join(outputDir, 'profiling-summary.json');
    await writeFile(outputPath, `${JSON.stringify(summary, null, 4)}\n`, 'utf8');
    console.log(`Wrote ${outputPath}`);
}

void main();
