const mongoose = require('mongoose');

let transactionSupport;

function isUnsupportedTransaction(error) {
  const message = String(error && error.message ? error.message : '');
  return (
    message.includes('Transaction numbers are only allowed') ||
    message.includes('replica set') ||
    message.includes('transactions are not supported')
  );
}

async function withTransaction(work) {
  if (transactionSupport === false) return work(null);

  const session = await mongoose.startSession();
  try {
    try {
      session.startTransaction();
    } catch (error) {
      if (isUnsupportedTransaction(error)) {
        transactionSupport = false;
        return work(null);
      }
      throw error;
    }

    const result = await work(session);
    await session.commitTransaction();
    transactionSupport = true;
    return result;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction().catch(() => {});
    }
    if (isUnsupportedTransaction(error)) {
      transactionSupport = false;
      return work(null);
    }
    throw error;
  } finally {
    session.endSession();
  }
}

module.exports = { withTransaction };
