import type { FarmAnimal, Pet } from '../../contract/index.js';

export interface RepoConfig {
    repo: string;
    pet: Pet;
    farm: FarmAnimal;
}

export interface Config {
    port: number;
    /** Your home folder, for ~ in projects.json. */
    home: string;
    /** When the stand-up is, as HH:MM; the clock tower rings before it. */
    standupTime: string | null;
    /** Your own Tempo API token, for the timesheet at the clock tower; empty when not set up (ADR 0076). */
    tempoToken: string;
    jira: {
        site: string;
        email: string;
        token: string;
        jql: string;
        projects: string[];
        /** The Jira field that holds an issue's sprints; empty for the Jira Cloud default. */
        sprintField: string;
        /** The Jira field that says who tests an issue; empty when there is none. */
        stakeholderField: string;
        /** Labels whose issues get a flat of their own, in or out of the sprint (ADR 0073). */
        labelGroups: string[];
        reviewWords: string[];
        accWords: string[];
        stagingWords: string[];
        doneWords: string[];
    };
    helpers: {
        /** Folder where helpers started from the village run. */
        cwd: string;
        claudeBin: string;
        tmuxBin: string;
        /** The most helpers at work at once; 0 for no limit. */
        maxWorking: number;
        /** Below this many percent free memory, no helper starts; 0 to never look. */
        minMemoryFree: number;
        /** The tokens a helper's model can hold: its backpack fills against this (ADR 0030). */
        contextWindow: number;
        /** A helper with a full backpack hands over to a fresh one by itself (ADR 0030). */
        autoHandover: boolean;
    };
    github: {
        repos: RepoConfig[];
        mergedDays: number;
        /** Authors whose pull requests stay out of the village, such as dependabot. */
        ignoreAuthors: string[];
    };
    /** The docker environments the generator house wakes up, in this order; empty when DOCKER_ENVS is not set. */
    docker: { name: string; path: string }[];
    /** An Oracle Cloud API key to read your servers with, or null when OCI_* is not filled in. */
    oci: { tenancy: string; user: string; fingerprint: string; keyFile: string; region: string } | null;
    /** Acceptance over ssh, or null when ACC_SSH is not set. */
    acc: {
        target: string;
        root: string;
        apps: AccAppConfig[];
        redisPort: number;
    } | null;
}

export interface AccAppConfig {
    name: string;
    /** Its folder under the publisher root. */
    folder: string;
    /** The address of an issue's environment, with {key} in it; null when unknown. */
    url: string | null;
}

// Same set as your sprint board: everything in the open sprint, yours and your colleagues'.
const DEFAULT_JQL = 'sprint in openSprints() ORDER BY updated DESC';
const PETS: readonly Pet[] = ['dog', 'cat', 'rabbit', 'chicken', 'parrot', 'turtle', 'guineaPig'];
const FARM_ANIMALS: readonly FarmAnimal[] = ['sheep', 'cow', 'pig', 'goat', 'alpaca', 'horse'];
/** Farm animals that were renamed: the chicken on the farm became a pig when the chicken became a pet. */
const FORMER_FARM_ANIMALS: Record<string, FarmAnimal> = { chicken: 'pig' };

const list = (value: string): string[] =>
    value
        .split(',')
        .map(part => part.trim().toLowerCase())
        .filter(Boolean);

/** ACC_APPS: `Name=folder=address` per app, separated by commas; the address may hold {key}. */
export function parseAccApps(value: string): AccAppConfig[] {
    return value
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
        .flatMap(part => {
            const [name = '', folder = '', ...url] = part.split('=');
            return name.trim() && folder.trim() ? [{ name: name.trim(), folder: folder.trim(), url: url.join('=').trim() || null }] : [];
        });
}

/** A time of day as HH:MM ("9:30" becomes "09:30"), or null when it is not one. */
export function timeOfDay(value: string | undefined): string | null {
    const match = (value ?? '').trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
    return match ? `${match[1]?.padStart(2, '0')}:${match[2]}` : null;
}

export function parseRepos(value: string): RepoConfig[] {
    return value
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
        .map(part => {
            const [repo = '', animals = 'dog/sheep'] = part.split(':');
            const [pet, given = ''] = animals.split('/');
            const farm = FORMER_FARM_ANIMALS[given] ?? given;
            return {
                repo,
                pet: PETS.includes(pet as Pet) ? (pet as Pet) : 'dog',
                farm: FARM_ANIMALS.includes(farm as FarmAnimal) ? (farm as FarmAnimal) : 'sheep',
            };
        });
}

/** DOCKER_ENVS: folders with a compose file, separated by commas; ~ is your home folder. Named after the folder. */
export function parseDockerEnvs(value: string, home: string): { name: string; path: string }[] {
    const folders = value
        .split(',')
        .map(folder => folder.trim())
        .filter(Boolean);
    return folders.map(folder => {
        const path = (folder.startsWith('~/') ? `${home}/${folder.slice(2)}` : folder).replace(/\/+$/, '');
        return { name: path.split('/').pop() || path, path };
    });
}

/** A whole number of zero or more, or the fallback when the value is not one. */
export function wholeNumber(value: string | undefined, fallback: number): number {
    const n = Number((value ?? '').trim());
    return (value ?? '').trim() !== '' && Number.isInteger(n) && n >= 0 ? n : fallback;
}

export function config(env: NodeJS.ProcessEnv = process.env): Config {
    return {
        port: Number(env.PORT || 4747),
        home: env.HOME || process.cwd(),
        standupTime: timeOfDay(env.STANDUP_TIME),
        tempoToken: (env.TEMPO_TOKEN || '').trim(),
        jira: {
            site: env.JIRA_SITE || '',
            email: env.JIRA_EMAIL || '',
            token: env.JIRA_TOKEN || '',
            jql: env.JIRA_JQL || DEFAULT_JQL,
            projects: list(env.JIRA_PROJECTS || '').map(key => key.toUpperCase()),
            sprintField: (env.JIRA_SPRINT_FIELD || '').trim(),
            stakeholderField: (env.JIRA_STAKEHOLDER_FIELD || '').trim(),
            labelGroups: list(env.JIRA_LABEL_GROUPS || ''),
            reviewWords: list(env.JIRA_REVIEW_STATUSES || 'review,beoordel'),
            accWords: list(env.JIRA_ACC_STATUSES || 'acc,accept,test'),
            stagingWords: list(env.JIRA_STAGING_STATUSES || 'staging'),
            doneWords: list(env.JIRA_DONE_STATUSES || ''),
        },
        helpers: {
            cwd: env.TERMINAL_CWD || env.HOME || process.cwd(),
            claudeBin: env.CLAUDE_BIN || 'claude',
            tmuxBin: env.TMUX_BIN || 'tmux',
            maxWorking: wholeNumber(env.MAX_WORKING_HELPERS, 3),
            minMemoryFree: Math.min(100, wholeNumber(env.MIN_FREE_MEMORY, 15)),
            contextWindow: wholeNumber(env.CONTEXT_WINDOW, 1_000_000) || 1_000_000,
            autoHandover: /^(1|true|yes|on)$/i.test((env.AUTO_HANDOVER ?? '').trim()),
        },
        github: {
            repos: parseRepos(env.GITHUB_REPOS || ''),
            mergedDays: Number(env.MERGED_DAYS || 14),
            ignoreAuthors: list(env.GITHUB_IGNORE_AUTHORS ?? 'dependabot'),
        },
        docker: parseDockerEnvs(env.DOCKER_ENVS || '', env.HOME || process.cwd()),
        oci:
            env.OCI_TENANCY && env.OCI_USER && env.OCI_FINGERPRINT && env.OCI_KEY_FILE && env.OCI_REGION
                ? {
                      tenancy: env.OCI_TENANCY.trim(),
                      user: env.OCI_USER.trim(),
                      fingerprint: env.OCI_FINGERPRINT.trim(),
                      keyFile: env.OCI_KEY_FILE.trim().replace(/^~(?=\/)/, env.HOME || '~'),
                      region: env.OCI_REGION.trim(),
                  }
                : null,
        acc: env.ACC_SSH
            ? {
                  target: env.ACC_SSH.trim(),
                  root: env.ACC_ROOT || '/var/www/publisher',
                  apps: parseAccApps(env.ACC_APPS || ''),
                  redisPort: Number(env.ACC_REDIS_PORT || 6379),
              }
            : null,
    };
}
