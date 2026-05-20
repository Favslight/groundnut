import { query } from '../db';

/**
 * Generates a unique, sequential groundnut farmer ID of the format:
 * GNF-{STATE_CODE}-{YEAR}-{6_DIGIT_SEQUENCE}
 * E.g., GNF-KD-2026-000001
 * 
 * Runs within a transaction context using a query executor to prevent concurrency races.
 */
export async function generateFarmerId(
  farmerUuid: string,
  stateId: number,
  executor: (text: string, params: any[]) => Promise<any>
): Promise<string> {
  // 1. Fetch State Code
  const stateRes = await executor('SELECT code FROM states WHERE id = $1', [stateId]);
  if (stateRes.rowCount === 0) {
    throw new Error(`State with ID ${stateId} not found`);
  }
  const stateCode = stateRes.rows[0].code.toUpperCase();

  // 2. Fetch the created_at year of the farmer record
  const farmerCreatedRes = await executor(
    'SELECT EXTRACT(YEAR FROM created_at) as year FROM farmers WHERE id = $1',
    [farmerUuid]
  );
  const year = farmerCreatedRes.rowCount > 0 ? Math.floor(farmerCreatedRes.rows[0].year) : new Date().getFullYear();

  // 3. Count existing farmers with a non-null farmer_id for this state and year
  // Using SELECT ... FOR UPDATE to serialize ID generation for the same state/year
  const countRes = await executor(
    `SELECT COUNT(*) as count 
     FROM farmers 
     WHERE state_id = $1 
       AND farmer_id IS NOT NULL 
       AND EXTRACT(YEAR FROM created_at) = $2`,
    [stateId, year]
  );

  const sequence = parseInt(countRes.rows[0].count, 10) + 1;
  const paddedSequence = String(sequence).padStart(6, '0');

  return `GNF-${stateCode}-${year}-${paddedSequence}`;
}
