// Stands in for the Collector's client: only the login, which is the same account in every Ouphe app.
import { check, logIn, logInWithGoogle, supabase } from '@/lib/cloud';

export const base44 = {
  auth: {
    login: logIn,
    google: logInWithGoogle,
    register: async (email, password) => check(await supabase.auth.signUp({ email: email.trim(), password })),
    resend: async (email) => check(await supabase.auth.resend({ type: 'signup', email: email.trim() })),
    enterCode: async (email, code, type) => check(await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type })),
    resetPasswordRequest: async (email) => check(await supabase.auth.resetPasswordForEmail(email.trim())),
    resetPassword: async (password) => check(await supabase.auth.updateUser({ password })),
    changePassword: async (email, old, next) => {
      check(await supabase.auth.signInWithPassword({ email, password: old }));
      check(await supabase.auth.updateUser({ password: next }));
      check(await supabase.auth.signOut({ scope: 'others' }));   // everybody else has to log in again
    },
  },
};
