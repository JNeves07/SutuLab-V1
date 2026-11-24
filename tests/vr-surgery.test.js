import test from 'node:test';
import assert from 'node:assert/strict';
import { VRSurgery } from '../src/vr/surgery.js';

function makeSurgery({ step, heldKind = null }) {
  const controller = { userData: { index: 0, inputSource: null } };
  const calls = [];
  const app = {
    currentStep: step,
    controllers: [controller],
    toast: () => {},
    tray: { group: { visible: true } },
    logEvent: () => {},
  };
  const surgery = new VRSurgery(app);
  surgery.active = true;
  surgery.ensureTools = () => {};
  if (heldKind) surgery.held.set(0, heldKind);
  for (const name of ['confirmEntry', 'confirmDepth', 'confirmExit', 'confirmAngle', 'confirmKnot']) {
    surgery[name] = () => {
      calls.push(name);
      return true;
    };
  }
  return { surgery, controller, calls };
}

test('gatilho confirma gesto na etapa de execução', () => {
  const cases = [
    [{ id: 'execucao', phase: 'entry' }, 'holder', 'confirmEntry'],
    [{ id: 'execucao', phase: 'depth' }, 'holder', 'confirmDepth'],
    [{ id: 'execucao', phase: 'exit' }, 'holder', 'confirmExit'],
    [{ id: 'execucao', phase: 'angle' }, 'forceps', 'confirmAngle'],
    [{ id: 'nos', phase: 'run' }, 'forceps', 'confirmKnot'],
  ];
  for (const [step, heldKind, expected] of cases) {
    const { surgery, controller, calls } = makeSurgery({ step, heldKind });
    assert.equal(surgery.onSelectStart(controller), true, expected);
    assert.deepEqual(calls, [expected]);
  }
});

test('gatilho não é consumido fora de um gesto válido', () => {
  const cases = [
    [{ id: 'clinica' }, 'holder'],
    [{ id: 'execucao', phase: 'intro' }, 'holder'],
    [{ id: 'execucao', phase: 'entry' }, 'forceps'],
    [{ id: 'execucao', phase: 'angle' }, 'holder'],
    [{ id: 'nos', phase: 'done' }, 'forceps'],
    [{ id: 'execucao', phase: 'entry' }, null],
  ];
  for (const [step, heldKind] of cases) {
    const { surgery, controller, calls } = makeSurgery({ step, heldKind });
    assert.equal(surgery.onSelectStart(controller), false, `${step.id}/${step.phase}/${heldKind}`);
    assert.deepEqual(calls, []);
  }
});
