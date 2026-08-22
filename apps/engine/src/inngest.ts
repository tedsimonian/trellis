import { EventSchemas, Inngest } from 'inngest';

/**
 * The scheduler, which is the one thing in this product that decides *when*.
 *
 * Section 3.2 is emphatic that no scheduling may live on the device, on any
 * framework, and that this is an operating system constraint rather than an Expo
 * one. So it lives here, and the engine hosts the HTTP handler Inngest calls
 * back on rather than running a process of its own.
 *
 * Inngest steps are separate invocations, which is the property that matters for
 * a serverless deployment: a pass over many gardens is many short calls rather
 * than one long request that a function timeout would cut in half.
 */

/**
 * The events this engine answers to.
 *
 * One, and it is section 5.7's own: the forecast for a garden's cell moved
 * enough that its open tasks deserve re-testing before the next morning. The
 * daily pass needs no event because it is a cron.
 *
 * Declared as a type rather than as a Zod schema. Inngest 3's schema helper
 * reads Zod 3's internal shape and this repository is on Zod 4, so the runtime
 * check it would add does not compile; the payload is one identifier, and
 * `readSpaceState` refuses one that names no live space, which is the check
 * that matters.
 */
interface EngineEvents {
  'trellis/forecast.changed': {
    data: {
      /** The space whose cell moved. */
      garden_space_id: string;
    };
  };
}

/** The client every function and every send goes through. */
export const inngest = new Inngest({
  id: 'trellis-engine',
  // Mapped through a homomorphic type because Inngest wants a record and
  // TypeScript withholds an implicit index signature from an interface.
  schemas: new EventSchemas().fromRecord<{ [Name in keyof EngineEvents]: EngineEvents[Name] }>(),
});
