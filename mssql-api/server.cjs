
const path = require('path');

require('dotenv').config({
  path: path.join(__dirname, '.env')
});

console.log('VELOX ENV CHECK:', {
  server: process.env.VELOX_SQL_SERVER,
  port: process.env.VELOX_SQL_PORT,
  database: process.env.VELOX_SQL_DATABASE,
  usernameConfigured: !!process.env.VELOX_SQL_USER,
  passwordConfigured: !!process.env.VELOX_SQL_PASSWORD
});

const express = require('express');
const cors = require('cors');

// Existing VISA_2026 connection: Windows Authentication (optional, unused by VeloxHQ)
let sql = null;
try {
  sql = require('mssql/msnodesqlv8');
} catch {
  // msnodesqlv8 not installed; VeloxHQ uses standard mssql SQL Server Auth
}

// New VeloxHQ connection: SQL Server Authentication
const sqlAuth = require('mssql');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175'
  ]
}));

app.use(express.json());


// =====================================================
// 1. REMOTE VELOXHQ DATABASE CONNECTION
// =====================================================

const veloxDbConfig = {
  server: process.env.VELOX_SQL_SERVER,
  port: Number(process.env.VELOX_SQL_PORT),
  database: process.env.VELOX_SQL_DATABASE,

  user: process.env.VELOX_SQL_USER,
  password: process.env.VELOX_SQL_PASSWORD,

  options: {
    encrypt: false,
    trustServerCertificate: true
  },

  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

console.log('REMOTE VELOXHQ DATABASE:', {
  server: veloxDbConfig.server,
  port: veloxDbConfig.port,
  database: veloxDbConfig.database,
  authentication: 'SQL Server Authentication'
});

let veloxPoolPromise;

function getVeloxPool() {
  if (!veloxPoolPromise) {
    veloxPoolPromise = new sqlAuth.ConnectionPool(veloxDbConfig)
      .connect()
      .catch((error) => {
        veloxPoolPromise = null;
        throw error;
      });
  }

  return veloxPoolPromise;
}



// =====================================================
// 2. REMOTE VELOXHQ HEALTH CHECK
// =====================================================

app.get('/api/velox-health', async (req, res) => {
  try {
    const pool = await getVeloxPool();

    const result = await pool.request().query(`
      SELECT
        @@SERVERNAME AS ServerName,
        DB_NAME() AS DatabaseName,
        SUSER_SNAME() AS LoginName
    `);

    res.json({
      success: true,
      message: 'Remote VeloxHQ connection successful.',
      data: result.recordset
    });

  } catch (error) {
    console.error('VELOXHQ CONNECTION ERROR:', error);

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});



// =====================================================
// 3. START API SERVER
// =====================================================

app.listen(PORT, () => {
  console.log('======================================');
  console.log(`MSSQL API running on port ${PORT}`);
  console.log('VISA_2026 connection: Available');
  console.log('VeloxHQ connection: Configured');
  console.log('======================================');
});



// =====================================================
// 4. LOAD STATION LIST FROM REMOTE VELOXHQ
// =====================================================

app.get('/api/stations', async (req, res) => {
  try {
    const pool = await getVeloxPool();

    const result = await pool.request().query(`
      SELECT DISTINCT
          StoreID,
          StoreName AS StationName
      FROM dbo.lkp_RadarPumpToDSRNozzleMapping
      WHERE StoreID IS NOT NULL
        AND StoreName IS NOT NULL
      ORDER BY StoreID;
    `);

    res.json({
      success: true,
      data: result.recordset || []
    });

  } catch (error) {
    console.error('Station list error:', error);

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// =====================================================
// 5. GENERATE CASH TRANSACTIONS REPORT
// =====================================================

app.post('/api/cash-transactions', async (req, res) => {
  try {
    const { startDate, endDate, storeID } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start Date and End Date are required.'
      });
    }

    if (startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start Date cannot be later than End Date.'
      });
    }

    const selectedStoreID =
      storeID === null || storeID === undefined || storeID === ''
        ? null
        : Number(storeID);

    if (
      selectedStoreID !== null &&
      !Number.isInteger(selectedStoreID)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid station selection.'
      });
    }

    const pool = await getVeloxPool();

    const result = await pool.request()
      .input('StartDate', sqlAuth.Date, startDate)
      .input('EndDate', sqlAuth.Date, endDate)
      .input('StoreID', sqlAuth.Int, selectedStoreID)
      .execute('dbo.sp_GenerateRadarHQCashTransactions_V2');

    res.json({
      success: true,
      message: 'Cash transactions report generated.',
      data: result.recordset || []
    });

  } catch (error) {
    console.error('Cash transactions report error:', error);

    res.status(500).json({
      success: false,
      message: error.message || 'Unable to generate cash transactions report.'
    });
  }
});
