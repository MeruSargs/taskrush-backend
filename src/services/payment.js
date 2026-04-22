const Stripe = require('stripe');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// ── СОЗДАТЬ ПЛАТЁЖ И ЗАМОРОЗИТЬ ДЕНЬГИ ────────────────────────────────────────
// capture_method: 'manual' = деньги резервируются, но НЕ списываются сразу.
// Списание происходит только после подтверждения клиента (capturePayment)
const createAndHoldPayment = async ({ amount, currency, customerId, paymentMethodId, taskId, description }) => {
  const paymentIntent = await stripe.paymentIntents.create({
    amount,          // в наименьших единицах (геллеры для CZK)
    currency,        // 'czk'
    customer:        customerId,
    payment_method:  paymentMethodId,
    capture_method:  'manual',   // ← ключевое: заморозка без списания
    confirm:         true,        // подтверждаем сразу
    description,
    metadata: { task_id: taskId },
    return_url: 'taskrush://payment-complete',  // deep link для 3DS
  });

  return paymentIntent;
};

// ── СПИСАТЬ ЗАМОРОЖЕННЫЕ ДЕНЬГИ (после подтверждения клиента) ─────────────────
const capturePayment = async (paymentIntentId) => {
  return await stripe.paymentIntents.capture(paymentIntentId);
};

// ── ПЕРЕВЕСТИ ДЕНЬГИ РАБОТНИКУ (Stripe Connect) ───────────────────────────────
const transferToWorker = async ({ amount, currency, workerAccountId, taskId }) => {
  return await stripe.transfers.create({
    amount,
    currency,
    destination: workerAccountId,  // Stripe Connect аккаунт работника
    transfer_group: taskId,
    metadata: { task_id: taskId },
  });
};

// ── ВОЗВРАТ ДЕНЕГ КЛИЕНТУ ─────────────────────────────────────────────────────
const refundPayment = async (paymentIntentId) => {
  // Если деньги ещё заморожены (не capture) — просто отменяем
  try {
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (pi.status === 'requires_capture') {
      return await stripe.paymentIntents.cancel(paymentIntentId);
    }
    // Если уже списаны — делаем refund
    return await stripe.refunds.create({ payment_intent: paymentIntentId });
  } catch (err) {
    console.error('Refund error:', err);
    throw err;
  }
};

// ── СОЗДАТЬ STRIPE CUSTOMER (при регистрации клиента) ─────────────────────────
const createCustomer = async ({ name, email, phone }) => {
  return await stripe.customers.create({ name, email, phone });
};

// ── СОЗДАТЬ STRIPE CONNECT АККАУНТ (для работника, чтобы получать выплаты) ────
const createWorkerAccount = async ({ name, email }) => {
  const account = await stripe.accounts.create({
    type:    'express',   // упрощённый onboarding
    country: 'CZ',
    email,
    capabilities: {
      transfers: { requested: true },
    },
    business_type: 'individual',
    individual: { first_name: name.split(' ')[0] },
  });
  return account;
};

// ── ССЫЛКА ДЛЯ ONBOARDING РАБОТНИКА ──────────────────────────────────────────
const createOnboardingLink = async (accountId) => {
  const link = await stripe.accountLinks.create({
    account:     accountId,
    refresh_url: 'taskrush://stripe-refresh',
    return_url:  'taskrush://stripe-return',
    type:        'account_onboarding',
  });
  return link.url;
};

// ── WEBHOOK: обработка событий от Stripe ──────────────────────────────────────
// Вставь в Express router:
// app.post('/webhooks/stripe', express.raw({type:'application/json'}), handleWebhook)
const handleWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  switch (event.type) {
    case 'payment_intent.succeeded':
      console.log('💰 Payment succeeded:', event.data.object.id);
      break;
    case 'payment_intent.payment_failed':
      console.log('❌ Payment failed:', event.data.object.id);
      // TODO: уведомить клиента, отменить задание
      break;
    case 'transfer.created':
      console.log('✅ Transfer to worker:', event.data.object.id);
      break;
    default:
      console.log(`Unhandled Stripe event: ${event.type}`);
  }

  res.json({ received: true });
};

module.exports = {
  createAndHoldPayment,
  capturePayment,
  transferToWorker,
  refundPayment,
  createCustomer,
  createWorkerAccount,
  createOnboardingLink,
  handleWebhook,
};
