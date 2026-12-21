// The team Gmail's automatic replies. This does NOT run in the app: paste it into script.google.com, signed in as
// the team Gmail. No AI here, only the fixed templates below.
// Every 5 minutes it finds new AUTO-ANSWER emails from the app, checks each really came from our server, and sends
// the template for its topic to the person who wrote. ACTION NEEDED emails are never touched.
// Setup: Project Settings > Script Properties > add REPLY_SECRET (same value as FEEDBACK_REPLY_SECRET in Vercel),
// then run "setup" once. The topics must match the "auto" ones in lib/contact/topics.ts (a test checks).

var SENDER = "onboarding@resend.dev"; // the address in EMAIL_FROM; change both together
var DONE = "Auto-answered";
var CHECK = "Auto-answer failed";

var END = "\n\nThis is an automatic reply. If you need more help, just reply to this email.\n\nThe Learn2Speech team";

var TEMPLATES = {
  praise: "Hi,\n\nThank you for the kind words! We're glad you're using Learn2Speech, and we've shared your message with the team.",
  idea: "Hi,\n\nThank you for the idea! We've saved it with the other suggestions we look at when deciding what to work on.",
  dislike: "Hi,\n\nThank you for being honest with us. We've saved your feedback, and it helps us see what could be better.",
  accuracy: "Hi,\n\nThank you for telling us your results didn't look right. Automatic results can make mistakes, and background noise can affect them. We've saved your message for the team.",
  bug_recording: "Hi,\n\nSorry recording gave you trouble. We've saved your report. In the meantime, it can help to check that your browser is allowed to use the microphone, then refresh the page.",
  bug_upload: "Hi,\n\nSorry your upload gave you trouble. We've saved your report. In the meantime, it can help to check your connection and try again, or try a different file.",
  bug_results: "Hi,\n\nSorry your results gave you trouble. We've saved your report. In the meantime, it can help to wait a few minutes, refresh the page and try again.",
  bug_display: "Hi,\n\nThank you for pointing out that something didn't look right. We've saved your report. Replying with your device and browser would help us find it.",
  bug_slow: "Hi,\n\nSorry the site felt slow. We've saved your report. In the meantime, it can help to check your connection and refresh the page.",
  bug_other: "Hi,\n\nThank you for reporting this, and sorry for the trouble. We've saved your report. Replying with your device, browser and what you were doing would help us find it.",
  question_howto: "Hi,\n\nThank you for your question! The pages on our site explain how the main features work, so they're a good place to start. If that doesn't answer it, reply here and someone on the team will take a look.",
  question_general: "Hi,\n\nThank you for your question! Our About page covers what Learn2Speech is and how it works. If that doesn't answer it, reply here and someone on the team will take a look.",
  feedback_other: "Hi,\n\nThank you for writing to us! We've saved your message and shared it with the team.",
};

// Run once by hand: makes the labels and the 5-minute timer. Safe to run again.
function setup() {
  if (!secret()) throw new Error("Add REPLY_SECRET in Project Settings > Script Properties first.");
  GmailApp.createLabel(DONE);
  GmailApp.createLabel(CHECK);
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("answerNew").timeBased().everyMinutes(5).create();
}

function secret() {
  return PropertiesService.getScriptProperties().getProperty("REPLY_SECRET");
}

function answerNew() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // the last run is still going
  try {
    var done = GmailApp.getUserLabelByName(DONE);
    var check = GmailApp.getUserLabelByName(CHECK);
    var query = "from:" + SENDER + ' subject:"AUTO-ANSWER" newer_than:7d -label:auto-answered -label:auto-answer-failed';
    GmailApp.search(query, 0, 20).forEach(function (thread) {
      if (MailApp.getRemainingDailyQuota() < 1) return; // Gmail's daily limit: the rest wait until tomorrow
      var message = thread.getMessages()[0];
      var to = replyAddress(message);
      if (!to) {
        thread.addLabel(check);
        thread.moveToInbox();
        return;
      }
      thread.addLabel(done); // first, so a crash can never send the same reply twice
      try {
        GmailApp.sendEmail(to, "Thanks for contacting Learn2Speech", TEMPLATES[message.getHeader("X-L2S-Topic")] + END, { name: "Learn2Speech" });
      } catch (e) {
        console.error("Reply failed: " + e.message);
        thread.removeLabel(done);
        thread.addLabel(check);
        thread.moveToInbox();
      }
    });
  } finally {
    lock.releaseLock();
  }
}

// The address to answer, or null unless our server signed this exact message, topic and address
function replyAddress(message) {
  var topic = message.getHeader("X-L2S-Topic");
  var to = (message.getReplyTo().match(/[^\s<>",]+@[^\s<>",]+/) || [""])[0].toLowerCase();
  if (!to || !Object.prototype.hasOwnProperty.call(TEMPLATES, topic)) return null;
  var signed = Utilities.base64Encode(Utilities.computeHmacSha256Signature(message.getHeader("X-L2S-Id") + "|" + topic + "|" + to, secret()));
  return signed === message.getHeader("X-L2S-Signature") ? to : null;
}
