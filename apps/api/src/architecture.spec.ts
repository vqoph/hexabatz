import { projectFiles } from 'archunit';

/**
 * Enforces the documented hexagonal layering for apps/api:
 * api → app → domain; infra → app + domain; domain has no layer deps.
 *
 * Nest composition roots (`*.module.ts` under app/) may import infra for DI wiring.
 * Specs may import concrete infra — excluded from the app ↛ infra rule.
 * Domain entity cycles (MikroORM bidirectional relations) are excluded from haveNoCycles.
 */
describe('API architecture', () => {
  it('should not have circular dependencies outside domain entities', async () => {
    // MikroORM bidirectional relations (e.g. Document ↔ DocumentMember) are intentional.
    const rule = projectFiles()
      .inFolder('src/**', {
        except: { inFolder: 'src/domain/entities/**' },
      })
      .should()
      .haveNoCycles();
    await expect(rule).toPassAsync();
  });

  it('domain should not depend on app, api, or infra', async () => {
    const domain = projectFiles().inFolder('src/domain/**');
    await expect(domain.shouldNot().dependOnFiles().inFolder('src/app/**')).toPassAsync();
    await expect(domain.shouldNot().dependOnFiles().inFolder('src/api/**')).toPassAsync();
    await expect(domain.shouldNot().dependOnFiles().inFolder('src/infra/**')).toPassAsync();
  });

  it('app should not depend on api', async () => {
    const rule = projectFiles()
      .inFolder('src/app/**')
      .shouldNot()
      .dependOnFiles()
      .inFolder('src/api/**');
    await expect(rule).toPassAsync();
  });

  it('app production code should not depend on infra (Nest modules excepted)', async () => {
    const rule = projectFiles()
      .inPath('src/app/**/*.ts', {
        except: {
          withName: ['*.module.ts', '*.spec.ts'],
        },
      })
      .shouldNot()
      .dependOnFiles()
      .inFolder('src/infra/**');
    await expect(rule).toPassAsync();
  });
});
