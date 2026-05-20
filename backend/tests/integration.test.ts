// National Groundnut Intelligence Platform — Automated Integration Tests
// Location: /backend/tests/integration.test.ts
// Production Grade, Sequential Endpoint Verification

import { createServer } from '../src/app';
import { Pool } from 'pg';
import { config } from '../src/config';
import assert from 'assert';

async function runTests() {
  console.log('====================================================');
  console.log('STARTING INTEGRATION TESTS FOR THE GROUNDNUT LEDGER');
  console.log('====================================================');

  const app = createServer();
  const dbPool = new Pool({ connectionString: config.databaseUrl });

  try {
    // 1. Start Fastify server in memory (no socket port listening to avoid conflicts)
    await app.ready();
    console.log('[+] Fastify application context initialized successfully.');

    // 2. Validate clean database connection and seed states
    const statesCountRes = await dbPool.query('SELECT COUNT(*)::int as count FROM states');
    console.log(`[+] Verified database connectivity. Found ${statesCountRes.rows[0].count} seeded groundnut-producing states.`);
    assert(statesCountRes.rows[0].count > 0, 'States table should be pre-seeded in schema.sql');

    // Make sure we have Kaduna pre-seeded for location tests
    const kadunaStateRes = await dbPool.query("SELECT * FROM states WHERE code = 'KD'");
    assert(kadunaStateRes.rows.length > 0, 'Kaduna State (KD) should be pre-seeded.');
    const stateId = kadunaStateRes.rows[0].id;

    // Make sure we have Makarfi LGA pre-seeded for location tests
    const makarfiLgaRes = await dbPool.query("SELECT * FROM lgas WHERE name = 'Makarfi' AND state_id = $1", [stateId]);
    assert(makarfiLgaRes.rows.length > 0, 'Makarfi LGA in Kaduna should be pre-seeded.');
    const lgaId = makarfiLgaRes.rows[0].id;

    // Create unique phone numbers for test repeatability (11 digits for Nigerian format)
    const randomSuffix = Math.floor(10000000 + Math.random() * 90000000);
    const farmerPhone = `080${randomSuffix}`;
    const adminPhone = `090${randomSuffix}`;
    const password = 'securepassword123';

    // 3. Test API Health Check Endpoint
    console.log('\n[TEST 1] Pinging Health Check Endpoint...');
    const healthRes = await app.inject({
      method: 'GET',
      url: '/health',
    });
    assert.strictEqual(healthRes.statusCode, 200, 'Health check should return status code 200');
    console.log('-> SUCCESS: Health endpoint returned 200 OK.', healthRes.body);

    // 4. Test Farmer User Registration
    console.log('\n[TEST 2] Registering Test Farmer User...');
    const regFarmerRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        phone_number: farmerPhone,
        email: `farmer_${randomSuffix}@domain.com`,
        password,
        full_name: 'Usman Ibrahim Makarfi',
        role: 'FARMER',
      },
    });
    console.log('-> Registration response body:', regFarmerRes.body);
    assert.strictEqual(regFarmerRes.statusCode, 201, 'Farmer registration should return status code 201');
    const farmerAuthData = JSON.parse(regFarmerRes.body);
    assert(farmerAuthData.token, 'Registration should return signed JWT token');
    console.log('-> SUCCESS: Farmer registered. Token signed.', farmerAuthData.user.full_name);

    // 5. Test Farmer User Login
    console.log('\n[TEST 3] Authorizing Test Farmer Login...');
    const loginFarmerRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: `farmer_${randomSuffix}@domain.com`,
        password,
      },
    });
    assert.strictEqual(loginFarmerRes.statusCode, 200, 'Farmer login should return status code 200');
    const farmerLoginData = JSON.parse(loginFarmerRes.body);
    const farmerToken = farmerLoginData.token;
    assert(farmerToken, 'Login should return valid token');
    console.log('-> SUCCESS: Farmer login authorized.');

    // 6. Test Farmer Profile Location Completion
    console.log('\n[TEST 4] Completing Farmer Profile Mappings...');
    const profileUpdateRes = await app.inject({
      method: 'PUT',
      url: '/api/farmers/profile',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
      },
      payload: {
        state_id: stateId,
        lga_id: lgaId,
        identity_type: 'NIN',
        identity_url: 'https://cloudinary.com/my_nin_proof.png',
        profile_photo_url: 'https://cloudinary.com/my_avatar.png',
      },
    });
    assert.strictEqual(profileUpdateRes.statusCode, 200, 'Profile update should return status code 200');
    const updatedFarmer = JSON.parse(profileUpdateRes.body);
    assert.strictEqual(updatedFarmer.state_id, stateId, 'State ID should match');
    assert.strictEqual(updatedFarmer.lga_id, lgaId, 'LGA ID should match');
    console.log('-> SUCCESS: Farmer profile synced with state and LGA seeds.', updatedFarmer.state_name, '/', updatedFarmer.lga_name);

    // 7. Test Manual Payment Reference Upload
    console.log('\n[TEST 5] Submitting Manual Bank Transfer proof...');
    const paymentUploadRes = await app.inject({
      method: 'POST',
      url: '/api/payments/upload',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
      },
      payload: {
        payment_reference: `TXN-${randomSuffix}`,
        uploaded_receipt: 'Usman Bank Transfer proof details',
        amount: 5000.00,
      },
    });
    assert.strictEqual(paymentUploadRes.statusCode, 201, 'Payment upload should return status code 201');
    const paymentRecord = JSON.parse(paymentUploadRes.body);
    assert.strictEqual(paymentRecord.payment_reference, `TXN-${randomSuffix}`, 'Payment reference must match');
    console.log('-> SUCCESS: Manual receipt uploaded. Awaiting audit verification.');

    // 8. Register Admin User
    console.log('\n[TEST 6] Registering Test Admin User...');
    const regAdminRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        phone_number: adminPhone,
        email: `admin_${randomSuffix}@domain.com`,
        password,
        full_name: 'Registry Auditor',
        role: 'ADMIN',
      },
    });
    assert.strictEqual(regAdminRes.statusCode, 201, 'Admin registration should return status code 201');
    const adminToken = JSON.parse(regAdminRes.body).token;
    console.log('-> SUCCESS: Administrative Auditor user established.');

    // 9. Query Pending Payments Queue
    console.log('\n[TEST 7] Querying Pending Payments queue as Admin...');
    const pendingQueueRes = await app.inject({
      method: 'GET',
      url: '/api/payments/pending',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    assert.strictEqual(pendingQueueRes.statusCode, 200, 'Pending queue should return status code 200');
    const pendingList = JSON.parse(pendingQueueRes.body) as any[];
    const pendingPayment = pendingList.find((p) => p.payment_reference === `TXN-${randomSuffix}`);
    assert(pendingPayment, 'Should find the newly uploaded payment reference in queue');
    console.log('-> SUCCESS: Payment proof located in manual audit ledger.');

    // 10. Approve Payment and Verify Farmer Unique ID Generation
    console.log('\n[TEST 8] Approving Payment and Generating Unique groundnut Farmer ID...');
    const approvePaymentRes = await app.inject({
      method: 'POST',
      url: `/api/payments/${pendingPayment.id}/review`,
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      payload: {
        action: 'APPROVE',
      },
    });
    assert.strictEqual(approvePaymentRes.statusCode, 200, 'Payment approval should return status code 200');
    const approveData = JSON.parse(approvePaymentRes.body);
    const generatedFarmerId = approveData.farmer_id;
    assert(generatedFarmerId, 'Should return generated unique groundnut farmer ID string');
    console.log('-> SUCCESS: Payment approved. Farmer is upgraded to ACTIVE.');
    console.log('-> ISSUED LEADER UNIQUE ID IS:', generatedFarmerId);

    // 11. Create Farm Map Record
    console.log('\n[TEST 9] Logging Farm acreage map as verified farmer...');
    const logFarmRes = await app.inject({
      method: 'POST',
      url: '/api/farmers/farms',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
      },
      payload: {
        farm_name: 'Makarfi Groundnut Hectares',
        size_hectares: 15.6,
        latitude: 11.234567,
        longitude: 7.543210,
        crop_variety: 'Samnut 24',
      },
    });
    assert.strictEqual(logFarmRes.statusCode, 201, 'Farm logging should return status code 201');
    const farmRecord = JSON.parse(logFarmRes.body);
    assert.strictEqual(farmRecord.farm_name, 'Makarfi Groundnut Hectares', 'Farm name should match');
    console.log('-> SUCCESS: Farm size mapped in registry ledger.', farmRecord.size_hectares, 'HA');

    // 12. Retrieve Farmer's Farms List
    console.log('\n[TEST 10] Retrieving farmer\'s maps lists...');
    const listFarmsRes = await app.inject({
      method: 'GET',
      url: '/api/farmers/farms',
      headers: {
        Authorization: `Bearer ${farmerToken}`,
      },
    });
    assert.strictEqual(listFarmsRes.statusCode, 200, 'Retrieve farms should return status code 200');
    const farmsList = JSON.parse(listFarmsRes.body) as any[];
    assert(farmsList.length > 0, 'Farms list should not be empty');
    console.log('-> SUCCESS: Farmer maps queried. Ledger count:', farmsList.length);

    console.log('\n====================================================');
    console.log('ALL INTEGRATION TESTS PASSED SUCCESSFULLY! 100% OK');
    console.log('====================================================');

  } catch (error) {
    console.error('\n[!] INTEGRATION TESTS FAILED WITH EXCEPTION:');
    console.error(error);
    process.exit(1);
  } finally {
    // Graceful close of resources
    await dbPool.end();
    await app.close();
    console.log('[+] Resources terminated gracefully. Exiting.');
    process.exit(0);
  }
}

runTests();
