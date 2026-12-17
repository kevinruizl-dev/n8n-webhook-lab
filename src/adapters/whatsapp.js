export const whatsappAdapter = {
  label: "WhatsApp",
  build({ text, config, messageId, timestamp }) {
    const digits = config.contact.replace(/\D/g, "") || "50370001234";
    const phoneNumberId = digits;
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "SIMULATED_WABA_ID",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: config.contact,
                  phone_number_id: phoneNumberId,
                },
                contacts: [
                  { profile: { name: config.name }, wa_id: digits },
                ],
                messages: [
                  {
                    from: digits,
                    id: messageId,
                    timestamp: String(timestamp),
                    type: "text",
                    text: { body: text },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    if (config.simulation) {
      payload.simulation = true;
    }

    if (config.metadata) {
      payload.simulator = {
        channel: "whatsapp",
        sent_at: new Date(timestamp * 1000).toISOString(),
        source: "webhook-lab",
      };
    }

    return payload;
  },
};
