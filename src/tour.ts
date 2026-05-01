// Locate `.turin/` and load tour.json + every referenced stop file.

import * as fs from 'fs/promises';
import * as path from 'path';
import * as stopMod from './stop';

export interface LoadedStop {
    filename: string;
    frontmatter: stopMod.StopFrontmatter;
    body: string;
}

export interface TourMeta {
    title?: string;
    description?: string;
    author?: string;
    created?: string;
}

export interface Tour {
    meta: TourMeta;
    stops: LoadedStop[];
    turinDir: string;
    projectRoot: string;
}

/// Walk upward from `start` looking for a `.turin/` directory.
/// Returns the absolute path, or undefined if none is found.
export async function findDir(start: string): Promise<string | undefined> {
    let dir = path.resolve(start);
    // Bound the loop by filesystem root.
    while (true) {
        const candidate = path.join(dir, '.turin');
        try {
            const stat = await fs.stat(candidate);
            if (stat.isDirectory()) {
                return candidate;
            }
        } catch {
            // not present; keep walking
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            return undefined;
        }
        dir = parent;
    }
}

export async function load(turinDir: string): Promise<Tour> {
    const indexPath = path.join(turinDir, 'tour.json');
    const text = await fs.readFile(indexPath, 'utf-8');
    const data = JSON.parse(text);

    const stops: LoadedStop[] = [];
    for (const filename of (data.stops ?? [])) {
        const stopPath = path.join(turinDir, filename);
        const parsed = await stopMod.parse(stopPath);
        stops.push({
            filename,
            frontmatter: parsed.frontmatter,
            body: parsed.body,
        });
    }

    return {
        meta: data.tour ?? {},
        stops,
        turinDir,
        projectRoot: path.dirname(turinDir),
    };
}
