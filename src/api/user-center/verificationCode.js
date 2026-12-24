import {onBeforeUnmount, ref} from "vue";
import {createMessage} from "/src/utils/message.js";
import {sendEmailCode, sendResetCode} from "/src/api/user-center/auth.js";

const VERIFICATION_CODE_COUNTDOWN = 60;

function useVerificationCode() {
  const isSendingCode = ref(false);
  const codeCountdown = ref(0);
  let countdownTimer = null;

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function startCountdown() {
    clearCountdown();
    codeCountdown.value = VERIFICATION_CODE_COUNTDOWN;
    countdownTimer = setInterval(() => {
      if (codeCountdown.value <= 1) {
        codeCountdown.value = 0;
        clearCountdown();
        return;
      }

      codeCountdown.value -= 1;
    }, 1000);
  }

  async function sendVerificationCode(account, mailUsage) {
    const target = String(account ?? '').trim();

    if (!target) {
      createMessage({type: 'warn', text: mailUsage === 'reset' ? '请先输入用户名或邮箱' : '请先输入邮箱'});
      return false;
    }

    if (isSendingCode.value || codeCountdown.value > 0) {
      return false;
    }

    isSendingCode.value = true;
    try {
      if (mailUsage === 'reset') {
        await sendResetCode(target);
        createMessage({type: 'success', text: '验证码已发送至账号绑定的邮箱'});
      } else {
        await sendEmailCode(target, mailUsage);
        createMessage({type: 'success', text: '验证码发送成功'});
      }
      startCountdown();
      return true;
    } catch {
      // 错误提示已由 TCL 拦截器（tclClient.js）统一弹出，这里仅返回失败状态
      return false;
    } finally {
      isSendingCode.value = false;
    }
  }

  onBeforeUnmount(clearCountdown);

  return {
    codeCountdown,
    isSendingCode,
    sendVerificationCode
  };
}

export {useVerificationCode};
