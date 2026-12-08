const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    const formattedDate =
      date instanceof Date
        ? date.toISOString().split('T')[0]
        : String(date).split('T')[0];

    console.log(
      `[REMINDER] start | ${new Date().toISOString()} | Sending SMS for ${appointmentNo} (${doctorName}, ${formattedDate} at ${timeSlot})`
    );

    // Simulate 2-second async SMS gateway call
    await delay(2000);

    console.log(
      `[REMINDER] done  | ${new Date().toISOString()} | SMS sent for ${appointmentNo}`
    );
  } catch (err) {
    console.error(
      `[REMINDER] error | ${new Date().toISOString()} | ${err.message}`
    );
  }
});
