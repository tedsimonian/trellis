import { z } from 'zod';

export const SENSOR_CONNECT_ROUTE = '/api/sensors/connect';

export const SENSOR_CONNECT_METHOD = 'POST';

const BRAND_KEY_CEILING = 128;

const brandKeySchema = z.string().trim().min(1).max(BRAND_KEY_CEILING);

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
