import { FamilyMember } from '../../../shared/models/family-member.model';
import { buildFamilyGraphElements } from './family-graph-elements';
import { FamilyGraphLayoutResult } from './family-graph-layout';

describe('buildFamilyGraphElements', () => {
  for (const relation of ['mother', 'father']) {
    it(`deduplicates inferred and stored ${relation} edges`, () => {
      const base: FamilyMember = { id: 'base', role: 'owner', firstName: 'Base', lastName: '', isAlive: true };
      const parent: FamilyMember = {
        id: 'parent', role: `owner_${relation}`, firstName: 'Parent', lastName: '', isAlive: true,
        parentOf: [{ id: 'edge', fromMemberId: 'parent', toMemberId: 'base', type: 'parent' }],
      };
      base.childOf = parent.parentOf;
      const layout: FamilyGraphLayoutResult = {
        posMap: new Map([['owner', { x: 0, y: 1 }], [parent.role, { x: 0, y: 0 }]]),
        dynamic: [parent], pairs: [], mateOf: new Map(),
        tierYs: { grandparents: 0, parents: 0, owner: 1 },
        isMobile: false, W: 100, H: 100, nodeSize: 1, labelMaxWidth: 100,
      };
      const elements = buildFamilyGraphElements({
        members: [base, parent], layout, defaultPhoto: '', apiUrl: '', showBirthInfo: false,
      });
      const edges = elements.filter((element) => element.data?.['relationship'] === 'parent');
      expect(edges.map((edge) => [edge.data?.source, edge.data?.target])).toEqual([[parent.role, 'owner']]);
    });
  }
});
