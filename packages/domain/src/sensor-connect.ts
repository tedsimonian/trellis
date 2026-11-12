import { z } from 'zod';

// A gardener's brand keys cross to the engine once, here, and nothing in the answer carries them back.

export const SENSOR_CONNECT_ROUTE = '/api/sensors/connect';

export const SENSOR_CONNECT_METHOD = 'POST';

const BRAND_KEY_CEILING = 128;

const brandKeySchema = z.string().trim().min(1).max(BRAND_KEY_CEILING);

// Without `sensor_id` the engine only lists the stations the keys reach. With one, it checks that
// the sensor's station is among them and stores the keys.
export const sensorConnectRequestSchema = z.strictObject({
  source: z.literal('ecowitt'),
  application_key: brandKeySchema,
  api_key: brandKeySchema,
  sensor_id: z.uuid().optional(),
});

export type SensorConnectRequest = z.infer<typeof sensorConnectRequestSchema>;

export const sensorConnectAnswerSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('stations'),
    stations: z.array(z.object({ vendor_ref: z.string(), name: z.string() })),
  }),
  z.object({ kind: z.literal('connected') }),
  z.object({ kind: z.literal('refused'), reason: z.string() }),
]);

export type SensorConnectAnswer = z.infer<typeof sensorConnectAnswerSchema>;
