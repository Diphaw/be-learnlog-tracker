import type { EntityManager } from '@mikro-orm/postgresql';
import { Seeder } from '@mikro-orm/seeder';

export class DatabaseSeeder extends Seeder {
  async run(_em: EntityManager): Promise<void> {
    // Register feature seeders here, e.g.:
    // return this.call(em, [UserSeeder]);
  }
}
