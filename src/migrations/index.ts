import * as migration_20261017_013959_initial_d1 from './20261017_013959_initial_d1';
import * as migration_20261019_155951_journal_publication_versions from './20261019_155951_journal_publication_versions';
import * as migration_20261130_120000_contact_intake from './20261130_120000_contact_intake';

export const migrations = [
  {
    up: migration_20261017_013959_initial_d1.up,
    down: migration_20261017_013959_initial_d1.down,
    name: '20261017_013959_initial_d1',
  },
  {
    up: migration_20261019_155951_journal_publication_versions.up,
    down: migration_20261019_155951_journal_publication_versions.down,
    name: '20261019_155951_journal_publication_versions'
  },
  {
    up: migration_20261130_120000_contact_intake.up,
    down: migration_20261130_120000_contact_intake.down,
    name: '20261130_120000_contact_intake'
  },
];
