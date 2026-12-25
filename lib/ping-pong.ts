const deliveryFormId = process.env.PING_PONG_DELIVERY_FORM_ID?.trim();
const returnFormId = process.env.PING_PONG_RETURN_FORM_ID?.trim();
const formIdPattern = /^\d{12,25}$/;

export const pingPongForms =
  deliveryFormId && returnFormId && deliveryFormId !== returnFormId &&
    formIdPattern.test(deliveryFormId) && formIdPattern.test(returnFormId)
    ? { deliveryFormId, returnFormId }
    : null;
