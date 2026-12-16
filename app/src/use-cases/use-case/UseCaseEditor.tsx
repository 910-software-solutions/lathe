import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { UseCaseKind } from '../../../../lathe/src/use-cases/use-case/model';
import type { StepOnPage, TestOnPage, UseCasePage } from '../../../../lathe/src/use-cases/use-case/read-model';
import { Button } from '../../components/Button';
import { addInput, addOrChangeFields, changeInput, CommandForm, draftOf, emptyDraft, Fields, formFields, LONG, RemoveQuestion, type Draft, type FieldSpec } from '../../edit/command-form';
import { IdField, type Choice } from '../../edit/fields';
import { AddMenu } from '../../edit/AddMenu';
import { useWriter, type Writer, type CommandInputs, type CommandRoute } from '../../edit/write';
import { navigate } from '../../router';
import { useAnnounce } from '../../shell/commands';
import { kindLabel, type RecordIndex } from '../../exploring/record-summaries/record-index';
import { addressOf } from '../../views/address';
import { USE_CASE_FIELDS } from './fields.generated';
import { stepsOf, useNextId } from './reads';
import '../../edit/edit.css';
import { useBackToActions } from '../../edit/back-to-actions';
import { kindWord, addedUnder } from '../../product/meta-model/reads';

// The Use case editor (LA-UCS-A11): the actions on a record of a use case, each sending one of the aggregate's own
// commands, POST /api/use-case/<command>, and nothing else. Edit sends its kind's Change with only what changed; Add
// opens an empty form for a kind that sits under the record in the use case, with the next free ID read from the
// aggregate (next-id), and sends its Add; Move, offered only for a kind the aggregate has a Move command for (a use
// case: Move a use case, to another domain of its product with a result there, then to its new address, that domain's
// ID in place of the old one's; a UC requirement: Move a UC requirement, to another use case of its product, then to
// its new address, the next free number there), sends that command; Remove
// says what goes with the record and sends its Remove. Each form is the shared command form (edit/command-form.tsx),
// its fields those of its command's input. A refusal shows every reason the command gave, in its own words, keeps what was
// entered, and changes nothing.

const withArticle = (index: RecordIndex, kind: UseCaseKind) => `${kind === 'uc_requirement' ? 'a' : /^[aeiou]/.test(kindWord(index.meta, kind)) ? 'an' : 'a'} ${kindWord(index.meta, kind)}`;

/** The kinds a record of another kind has under it inside the use case; the meta model says which sit under which. */
const INSIDE: readonly UseCaseKind[] = ['uc_requirement', 'flow', 'use_case_test', 'flow_step', 'flow_test'];

/** The kinds the aggregate has a Move command for, each with it: a record of another kind is never moved. */
const MOVE = { use_case: '/api/use-case/move-use-case', uc_requirement: '/api/use-case/move-uc-requirement' } as const satisfies Partial<Record<UseCaseKind, CommandRoute>>;
const movable = (kind: UseCaseKind): kind is keyof typeof MOVE => kind in MOVE;

type Mode = { mode: 'view' } | { mode: 'change' } | { mode: 'add'; kind: UseCaseKind } | { mode: 'move' } | { mode: 'remove' };

/** Every step of the use case, flow by flow. */
const stepsOfUseCase = (useCase: UseCasePage): StepOnPage[] => useCase.flows.flatMap(stepsOf);

/** A record of the use case with its actions; a form or the remove question shows in place of its page. */
export function UseCaseEditor({ index, useCase, id, kind, children }: { index: RecordIndex; useCase: UseCasePage; id: string; kind: UseCaseKind; children: ReactNode }) {
  const backToActions = useBackToActions();
  const writer = useWriter();
  const [mode, setMode] = useState<Mode>({ mode: 'view' });
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => { setMode({ mode: 'view' }); }, [id]);
  if (!writer) return <>{children}</>;
  const back = () => {
    setMode({ mode: 'view' });
    backToActions(`Change ${id}`, toolbar);
  };
  const context: FormContext = { index, useCase, writer, onDone: back };
  if (mode.mode === 'change') return <div className="spec-body"><ChangeForm context={context} id={id} kind={kind} /></div>;
  if (mode.mode === 'add') return <div className="spec-body"><AddForm context={context} parent={id} kind={mode.kind} /></div>;
  if (mode.mode === 'move') return <div className="spec-body">{kind === 'uc_requirement' ? <MoveRequirementForm context={context} id={id} /> : <MoveForm context={context} />}</div>;
  // A use case has one flow and a flow one flow test: once it has it, there is nothing more to add of that kind.
  const addable = addedUnder(index.meta, kind, INSIDE).filter((k) => (k !== 'flow' || useCase.flows.length === 0) && (k !== 'flow_test' || !useCase.flows.some((f) => f.flow.id === id && f.test)));
  return (
    <>
      <div className="record-actions" role="toolbar" aria-label={`Change ${id}`} ref={toolbar}>
        <Button icon="edit" onClick={() => setMode({ mode: 'change' })}>Edit</Button>
        {movable(kind) && <Button onClick={() => setMode({ mode: 'move' })}>Move</Button>}
        <AddMenu id={id} choices={addable.map((k) => ({ key: k, label: kindLabel(index, k) }))} onPick={(k) => setMode({ mode: 'add', kind: k as UseCaseKind })} />
        <Button icon="trash" danger onClick={() => setMode({ mode: 'remove' })} aria-expanded={mode.mode === 'remove'}>Remove</Button>
      </div>
      {mode.mode === 'remove' && (
        <RemoveQuestion index={index} id={id} label={kindWord(index.meta, kind)} goes={goesWith(useCase, kind, id)} then={addressOf(parentOf(useCase, kind, id))} onCancel={back}
          remove={() => writer.command(REMOVE[kind], { id })} />
      )}
      {children}
    </>
  );
}

// ---------- Forms ----------

interface FormContext {
  index: RecordIndex;
  useCase: UseCasePage;
  writer: Writer;
  onDone: () => void;
}

/** The records of the use case's product of one kind, as choices: what a field of the use case may name. */
function productChoices(index: RecordIndex, useCase: UseCasePage, kinds: readonly string[]): Choice[] {
  const product = index.byId.get(useCase.useCase.id)?.product;
  return [...index.byId.values()].filter((r) => kinds.includes(r.kind) && r.product === product).map((r) => ({ id: r.id, title: r.title }));
}

/** A domain's commands and queries, as choices: what a use case of that domain may name as its result. */
const resultChoices = (index: RecordIndex, domain: string): Choice[] =>
  [...index.byId.values()].filter((r) => (r.kind === 'command' || r.kind === 'query') && r.domain === domain).map((r) => ({ id: r.id, title: r.title }));

/**
 * The use case's fields, shared by its Add and Change: its long text, and its required result, one of its domain's
 * commands and queries (LA-STD-MODELING-R15, R20), named Result.
 */
const useCaseHints = (index: RecordIndex, domain: string) => ({
  goal: LONG,
  notes: LONG,
  result_id: {
    label: 'Result',
    choices: resultChoices(index, domain),
    description: 'The one command its actor invokes (a command use case) or the one query they ask (a query use case), of its domain: the use case is listed with its aggregate or read model.',
  },
});

/** The fields each kind's Add and Change take, from their inputs (Change leaves out the ID, Add the parent). */
function fieldsOf(context: FormContext, kind: UseCaseKind, adding: boolean): FieldSpec[] {
  const { index, useCase } = context;
  const F = USE_CASE_FIELDS;
  const startsFrom = { choices: productChoices(index, useCase, ['test_data_set']) };
  switch (kind) {
    case 'use_case':
      return addOrChangeFields(adding, F['/api/use-case/add-use-case'], 'domain_id', F['/api/use-case/change-use-case'], useCaseHints(index, useCase.useCase.domain_id));
    case 'uc_requirement':
      return addOrChangeFields(adding, F['/api/use-case/add-uc-requirement'], 'use_case_id', F['/api/use-case/change-uc-requirement'], { statement: LONG });
    case 'flow':
      return addOrChangeFields(adding, F['/api/use-case/add-flow'], 'use_case_id', F['/api/use-case/change-flow']);
    case 'flow_step': {
      // A variant's interface is one of those that offer the use case.
      const offering = new Set(useCase.flows.flatMap((f) => f.through.map((t) => t.interface)));
      const hints = {
        interface_id: {
          label: 'Variant of',
          choices: productChoices(index, useCase, ['interface']).filter((c) => offering.has(c.id)),
          description: `Empty when every interface that offers ${useCase.useCase.id} does the step; else the one interface that alone does it.`,
        },
        fulfills: { choices: useCase.requirements.map(({ requirement: r }) => ({ id: r.id, title: r.title })), description: `The UC requirements of ${useCase.useCase.id} it fulfills.` },
        invokes: { choices: productChoices(index, useCase, ['command', 'query']) },
        exchanges_with: { choices: productChoices(index, useCase, ['integration']) },
      };
      return addOrChangeFields(adding, F['/api/use-case/add-flow-step'], 'flow_id', F['/api/use-case/change-flow-step'], hints);
    }
    case 'use_case_test':
      return addOrChangeFields(adding, F['/api/use-case/add-use-case-test'], 'uc_requirement_id', F['/api/use-case/change-use-case-test'], { manual_reason: LONG, when: LONG, then: LONG, notes: LONG, starts_from: startsFrom });
    case 'flow_test':
      return addOrChangeFields(adding, F['/api/use-case/add-flow-test'], 'flow_id', F['/api/use-case/change-flow-test'], { manual_reason: LONG, expected_result: LONG, notes: LONG, starts_from: startsFrom });
  }
}

/** The record's current values, by its input's field names: its row's columns and the links it starts. */
function currentOf(useCase: UseCasePage, kind: UseCaseKind, id: string): Record<string, unknown> {
  const tested = (t: TestOnPage<object>) => ({ ...t.test, starts_from: t.startsFrom });
  switch (kind) {
    case 'use_case':
      return { ...useCase.useCase, actors: useCase.actors };
    case 'uc_requirement':
      return { ...useCase.requirements.find((r) => r.requirement.id === id)!.requirement };
    case 'flow':
      return { ...useCase.flows.find((f) => f.flow.id === id)!.flow };
    case 'flow_step': {
      const step: StepOnPage = stepsOfUseCase(useCase).find((s) => s.step.id === id)!;
      return { ...step.step, invokes: step.invokes ?? undefined, fulfills: step.fulfills, exchanges_with: step.exchangesWith };
    }
    case 'use_case_test':
      return tested(useCase.requirements.flatMap((r) => r.tests).find((t) => t.test.id === id)!);
    case 'flow_test':
      return tested(useCase.flows.find((f) => f.test?.test.id === id)!.test!);
  }
}

/** Each kind's Change command. */
const CHANGE: Record<UseCaseKind, CommandRoute> = {
  use_case: '/api/use-case/change-use-case',
  uc_requirement: '/api/use-case/change-uc-requirement',
  flow: '/api/use-case/change-flow',
  flow_step: '/api/use-case/change-flow-step',
  use_case_test: '/api/use-case/change-use-case-test',
  flow_test: '/api/use-case/change-flow-test',
};

/** Each kind's Add command, and the field that names its parent. */
const ADD: Record<UseCaseKind, { route: CommandRoute; parent: string }> = {
  use_case: { route: '/api/use-case/add-use-case', parent: 'domain_id' },
  uc_requirement: { route: '/api/use-case/add-uc-requirement', parent: 'use_case_id' },
  flow: { route: '/api/use-case/add-flow', parent: 'use_case_id' },
  flow_step: { route: '/api/use-case/add-flow-step', parent: 'flow_id' },
  use_case_test: { route: '/api/use-case/add-use-case-test', parent: 'uc_requirement_id' },
  flow_test: { route: '/api/use-case/add-flow-test', parent: 'flow_id' },
};

/** Sends a command whose input this form has built to its kind's shape: the route names the type it takes. */
const send = (writer: Writer, route: CommandRoute, input: Record<string, unknown>) => writer.command(route, input as unknown as CommandInputs[typeof route]);

/** Edit: the record's Change, with only what changed (a field emptied is cleared where it may be). */
function ChangeForm({ context, id, kind }: { context: FormContext; id: string; kind: UseCaseKind }) {
  const { index, useCase, writer, onDone } = context;
  const announce = useAnnounce();
  const specs = fieldsOf(context, kind, false);
  const current = currentOf(useCase, kind, id);
  const [draft, setDraft] = useState<Draft>(() => draftOf(specs, current));
  const submit = async () => {
    const input = changeInput(index, specs, draft, current, { id });
    if (Object.keys(input).length === 1) { announce('Nothing changed'); onDone(); return null; }
    const answer = await send(writer, CHANGE[kind], input);
    if (answer.ok) { announce(`Saved ${id}`); onDone(); }
    return answer;
  };
  return (
    <CommandForm eyebrow={kindWord(index.meta, kind).charAt(0).toUpperCase() + kindWord(index.meta, kind).slice(1)} title={`Edit ${id}`} submit={submit} saveLabel="Save" onCancel={onDone}>
      {(first) => <Fields index={index} specs={specs} draft={draft} setDraft={setDraft} first={first} />}
    </CommandForm>
  );
}

/** Add: an empty form for a kind under the record, its ID the next free one, sent as that kind's Add. */
function AddForm({ context, parent, kind }: { context: FormContext; parent: string; kind: UseCaseKind }) {
  const { index, useCase, writer, onDone } = context;
  const announce = useAnnounce();
  const specs = fieldsOf(context, kind, true);
  const next = useNextId(kind, parent, index);
  const [draft, setDraft] = useState<Draft>(() => ({
    ...emptyDraft(),
    text: { path: kind === 'flow_step' ? 'main' : '', ...(kind === 'flow_step' ? { position: String(nextPosition(stepsOfUseCase(useCase).filter((s) => s.step.flow_id === parent))) } : {}) },
  }));
  // The suggested ID fills the field once it is read, unless something was typed there first.
  useEffect(() => {
    if (next.state === 'read') setDraft((d) => (d.text.id ? d : { ...d, text: { ...d.text, id: next.answer } }));
  }, [next]);
  const submit = async () => {
    const input = addInput(index, specs, draft, { [ADD[kind].parent]: parent });
    const answer = await send(writer, ADD[kind].route, input);
    if (answer.ok) {
      announce(`Added ${String(input.id)}`);
      navigate(addressOf(String(input.id)));
    }
    return answer;
  };
  return (
    <CommandForm eyebrow={`New ${kindWord(index.meta, kind)} under ${parent}`} title={`Add ${withArticle(index, kind)}`} submit={submit} saveLabel={`Add ${kindWord(index.meta, kind)}`} onCancel={onDone}>
      {(first) => <Fields index={index} specs={specs} draft={draft} setDraft={setDraft} first={first} />}
    </CommandForm>
  );
}

/** One past the highest position on the main path, for a new step. */
const nextPosition = (steps: readonly StepOnPage[]) => Math.max(0, ...steps.filter((s) => (s.step.path || 'main') === 'main').map((s) => s.step.position)) + 1;

/**
 * Move: the use case to another domain of its product, as its own command: first the domain, then its result there, one
 * of that domain's commands and queries, since a use case sits in its result's domain. Then to its new address.
 */
function MoveForm({ context }: { context: FormContext }) {
  const { index, useCase, writer, onDone } = context;
  const announce = useAnnounce();
  const { id, domain_id: from, result_id: result } = useCase.useCase;
  const [domain, setDomain] = useState(from);
  const [target, setTarget] = useState(result);
  const formId = useId();
  const product = index.byId.get(id)?.product;
  const domains = index.domains.filter((d) => d.product === product).map((d) => ({ id: d.id, title: d.title }));
  const results = resultChoices(index, domain);
  const pickDomain = (next: string) => {
    setDomain(next);
    // The result it has stays chosen only where it is one of the domain's own.
    setTarget(index.byId.get(result)?.domain === next ? result : '');
  };
  const submit = async () => {
    if (domain === from) { announce('Nothing changed'); onDone(); return null; }
    const answer = await writer.command(MOVE.use_case, { id, domain_id: domain, ...(target ? { result_id: target } : {}) });
    if (answer.ok) {
      const moved = `${domain}${id.slice(from.length)}`;
      announce(`Moved ${id} to ${moved}`);
      navigate(addressOf(moved));
    }
    return answer;
  };
  return (
    <CommandForm eyebrow="Use case" title={`Move ${id}`} submit={submit} saveLabel="Move" onCancel={onDone}>
      {(first) => (
        <>
          <IdField id={`${formId}-domain`} label="Domain" required inputRef={first} choices={domains} value={domain} onChange={pickDomain}
            description={`The domain of its product it moves to; it takes that domain's ID in place of ${from}, and everything in the use case moves with it.`} />
          <IdField id={`${formId}-result`} label="Result" required choices={results} value={target} onChange={setTarget}
            description="Its result there: one of that domain's commands and queries, since a use case sits in its result's domain." />
        </>
      )}
    </CommandForm>
  );
}

/** The next free UC requirement ID under a use case: one past the highest number in use, as Move a UC requirement gives it. */
function nextRequirementId(index: RecordIndex, useCase: string): string {
  const numbers = [...index.byId.keys()].map((id) => new RegExp(`^${useCase}-R(\\d+)$`).exec(id)?.[1]).filter((n): n is string => n !== undefined).map(Number);
  return `${useCase}-R${String(Math.max(0, ...numbers) + 1).padStart(2, '0')}`;
}

/** Move: a UC requirement, with its tests, to another use case of its product, as its own command; then to its new address. */
function MoveRequirementForm({ context, id }: { context: FormContext; id: string }) {
  const { index, useCase, writer, onDone } = context;
  const announce = useAnnounce();
  const from = useCase.useCase.id;
  const [target, setTarget] = useState(from);
  const formId = useId();
  const choices = productChoices(index, useCase, ['use_case']);
  const submit = async () => {
    if (target === from) { announce('Nothing changed'); onDone(); return null; }
    const moved = nextRequirementId(index, target);
    const answer = await writer.command(MOVE.uc_requirement, { id, use_case_id: target });
    if (answer.ok) { announce(`Moved ${id} to ${moved}`); navigate(addressOf(moved)); }
    return answer;
  };
  return (
    <CommandForm eyebrow="UC requirement" title={`Move ${id}`} submit={submit} saveLabel="Move" onCancel={onDone}>
      {(first) => (
        <IdField id={`${formId}-use-case`} label="Use case" required inputRef={first} choices={choices} value={target} onChange={setTarget}
          description="The use case of its product whose goal it serves; it takes the next free number there, and its tests go with it." />
      )}
    </CommandForm>
  );
}

/** What goes with a record when it is removed, inside the use case: what sits under it. */
function goesWith(useCase: UseCasePage, kind: UseCaseKind, id: string): string[] {
  const testsOf = (requirement: string) => (useCase.requirements.find((r) => r.requirement.id === requirement)?.tests ?? []).map((t) => t.test.id);
  const ofFlow = (flow: string) => {
    const found = useCase.flows.find((f) => f.flow.id === flow);
    return found ? [...stepsOf(found).map((s) => s.step.id), ...(found.test ? [found.test.test.id] : [])] : [];
  };
  switch (kind) {
    case 'use_case':
      return [...useCase.requirements.flatMap((r) => [r.requirement.id, ...testsOf(r.requirement.id)]), ...useCase.flows.flatMap((f) => [f.flow.id, ...ofFlow(f.flow.id)])];
    case 'uc_requirement':
      return testsOf(id);
    case 'flow':
      return ofFlow(id);
    default:
      return [];
  }
}

/** Each kind's Remove command. */
const REMOVE: Record<UseCaseKind, CommandRoute> = {
  use_case: '/api/use-case/remove-use-case',
  uc_requirement: '/api/use-case/remove-uc-requirement',
  flow: '/api/use-case/remove-flow',
  flow_step: '/api/use-case/remove-flow-step',
  use_case_test: '/api/use-case/remove-use-case-test',
  flow_test: '/api/use-case/remove-flow-test',
};

/** The record a removed one's page gives way to: what it sits under. */
function parentOf(useCase: UseCasePage, kind: UseCaseKind, id: string): string {
  switch (kind) {
    case 'use_case': return useCase.useCase.domain_id;
    case 'uc_requirement':
    case 'flow': return useCase.useCase.id;
    case 'flow_step': return stepsOfUseCase(useCase).find((s) => s.step.id === id)!.step.flow_id;
    case 'use_case_test': return useCase.requirements.find((r) => r.tests.some((t) => t.test.id === id))!.requirement.id;
    case 'flow_test': return useCase.flows.find((f) => f.test?.test.id === id)!.flow.id;
  }
}

/**
 * Add a use case to a domain (from the domain's Use cases): the aggregate's own Add, its ID the next free one, its result
 * one of the domain's commands and queries. From a journey step that carries out nothing yet it opens with the step's
 * words as `title` and the result chosen there as `result`, and `afterAdd` links the step to the use case once it is added.
 */
export function AddUseCaseForm({ index, parent, onDone, title, result, afterAdd }: { index: RecordIndex; parent: string; onDone: () => void; title?: string; result?: string; afterAdd?: (id: string) => Promise<void> }) {
  const writer = useWriter()!;
  const announce = useAnnounce();
  const next = useNextId('use_case', parent, index);
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(), text: { ...(title ? { title } : {}), ...(result ? { result_id: result } : {}) } }));
  useEffect(() => {
    if (next.state === 'read') setDraft((d) => (d.text.id ? d : { ...d, text: { ...d.text, id: next.answer } }));
  }, [next]);
  const specs = formFields(USE_CASE_FIELDS['/api/use-case/add-use-case'], ['domain_id'], useCaseHints(index, parent));
  const submit = async () => {
    const input = addInput(index, specs, draft, { domain_id: parent });
    const answer = await send(writer, '/api/use-case/add-use-case', input);
    if (answer.ok) {
      announce(`Added ${String(input.id)}`);
      await afterAdd?.(String(input.id));
      navigate(addressOf(String(input.id)));
    }
    return answer;
  };
  return (
    <CommandForm eyebrow={`New use case under ${parent}`} title="Add a use case" submit={submit} saveLabel="Add use case" onCancel={onDone}>
      {(first) => <Fields index={index} specs={specs} draft={draft} setDraft={setDraft} first={first} />}
    </CommandForm>
  );
}
