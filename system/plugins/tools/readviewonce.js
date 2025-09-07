module.exports = {
  command: 'readviewonce',
  alias: ['rvo'],
  async run(m, { sock }) {
    if (!m.quoted) return m.reply("📝 Balas media dengan satu kali lihat");
    let messages = m.quoted;
    if (!messages.msg.viewOnce) return m.reply("❌ Itu bukan pesan sekali liat !");

    // To forward a view-once message, we can't just forward the message object.
    // We need to re-download the media and send it again.
    // However, the original code uses a trick by deleting the viewOnce property and using copyNForward.
    // Let's try to replicate that, but a more robust way would be to download and resend.
    try {
        // Create a deep copy to avoid modifying the original message object in cache
        let fwdMsg = JSON.parse(JSON.stringify(messages));
        delete fwdMsg.msg.viewOnce;

        await sock.copyNForward(m.cht, fwdMsg);
    } catch (e) {
        console.error("Failed to forward view-once message:", e);
        m.reply("Gagal meneruskan pesan sekali lihat.");
    }
  }
};
