<script setup>
import {computed, ref, watch} from "vue";
import {resetPassword} from "/src/api/user-center/auth.js";
import UserApiV2 from "/src/api/backend/UserApiV2.js";
import {clearUserSession} from "/src/api/user-center/userSession.js";
import {useVerificationCode} from "/src/api/user-center/verificationCode.js";
import {accountRules, emailRules, passwordRules, verificationCodeRules} from "/src/utils/user/authValidation.js";
import {createMessage} from "/src/utils/message.js";

const open = defineModel({type: Boolean, default: false});
const props = defineProps({
  initialAccount: {type: String, default: ""},
  signedIn: Boolean,
});
const emit = defineEmits(["success"]);

const accountInput = ref(null);
const account = ref("");
const code = ref("");
const newPassword = ref("");
const confirmation = ref("");
const submitting = ref(false);
const {codeCountdown, isSendingCode, sendVerificationCode} = useVerificationCode();
const busy = computed(() => submitting.value || isSendingCode.value);
// 旧账号可能没有登录用户名，OAuth 用户资料也不包含邮箱。
const fixedAccount = computed(() => props.signedIn && !!props.initialAccount);
const confirmRules = [value => value === newPassword.value || "两次输入的密码不一致"];

watch(open, (visible) => {
  account.value = visible ? props.initialAccount.trim() : "";
  code.value = "";
  newPassword.value = "";
  confirmation.value = "";
});

async function sendCode() {
  if (busy.value || codeCountdown.value > 0) return;
  if ((await accountInput.value.validate()).length) return;
  await sendVerificationCode(account.value, "reset");
}

async function submit(validation) {
  if (busy.value) return;
  submitting.value = true;
  try {
    const {valid} = await validation;
    if (!valid) return;
    await resetPassword(account.value, code.value, newPassword.value);
    if (props.signedIn) {
      // TCL 重置密码不会清除一图流自己的登录凭据。
      try {
        await UserApiV2.logout();
      } catch {
        // 会话已失效时仍需清理本地凭据。
      }
      clearUserSession();
    }
    createMessage({type: "success", text: "密码已重置，请使用新密码登录"});
    emit("success", account.value);
    open.value = false;
  } catch {
    // TCL 拦截器已提示失败原因，保留表单供用户修正。
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <v-dialog v-model="open" :persistent="busy" max-width="460">
    <v-card v-if="open" title="重置密码">
      <v-form @submit.prevent="submit" :disabled="busy">
        <v-card-text>
          <p class="mb-4">验证码将发送至账号绑定的邮箱。重置后需要重新登录。</p>
          <v-text-field
              ref="accountInput"
              v-model.trim="account"
              :label="fixedAccount ? '当前用户名' : signedIn ? '绑定邮箱' : '用户名或邮箱'"
              :readonly="fixedAccount"
              :rules="fixedAccount ? [] : signedIn ? emailRules : accountRules"
              autocomplete="username"
              variant="outlined"
              density="comfortable"
          >
            <template #append-inner>
              <v-btn
                  type="button"
                  color="primary"
                  variant="text"
                  size="small"
                  :loading="isSendingCode"
                  :disabled="busy || codeCountdown > 0"
                  @click="sendCode"
              >
                {{ codeCountdown > 0 ? codeCountdown + ' 秒后重发' : '发送验证码' }}
              </v-btn>
            </template>
          </v-text-field>
          <v-text-field
              v-model.trim="code"
              label="邮箱验证码"
              placeholder="请输入 6 位数字"
              :rules="verificationCodeRules"
              maxlength="6"
              inputmode="numeric"
              autocomplete="one-time-code"
              variant="outlined"
              density="comfortable"
          />
          <v-text-field
              v-model="newPassword"
              label="新密码"
              type="password"
              autocomplete="new-password"
              :rules="passwordRules"
              hint="6–32 位，仅支持字母、数字、@ 和下划线"
              persistent-hint
              variant="outlined"
              density="comfortable"
              class="mb-2"
          />
          <v-text-field
              v-model="confirmation"
              label="确认新密码"
              type="password"
              autocomplete="new-password"
              :rules="confirmRules"
              variant="outlined"
              density="comfortable"
          />
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn type="button" :disabled="busy" @click="open = false">取消</v-btn>
          <v-btn type="submit" color="primary" :loading="submitting" :disabled="busy">确认重置</v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>
