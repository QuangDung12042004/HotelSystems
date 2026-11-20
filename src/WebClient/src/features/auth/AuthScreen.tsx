import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import {
  AlertCircleIcon,
  BedIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  EyeIcon,
  EyeOffIcon,
  HotelIcon,
  KeyIcon,
  ShieldIcon,
  SparklesIcon,
  SpinnerIcon,
} from '../../components/Icons';
import {
  LoginFormValues,
  loginSchema,
  RegisterStaffFormValues,
  registerStaffSchema,
} from './schemas/authSchemas';
import { useLoginMutation, useRegisterStaffMutation } from './api/authMutations';

type AuthMode = 'login' | 'register';

interface AuthScreenProps {
  onBackToGuest?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBackToGuest }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);

  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterStaffMutation();

  const loginForm = useForm<LoginFormValues>({
    resolver: yupResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const registerForm = useForm<RegisterStaffFormValues>({
    resolver: yupResolver(registerStaffSchema),
    defaultValues: {
      userName: '',
      fullName: '',
      role: 'Manager',
      password: '',
      confirmPassword: '',
    },
  });

  const fillDemoAccount = (username: string) => {
    setMode('login');
    loginForm.setValue('username', username, { shouldValidate: true });
    loginForm.setValue('password', '123456', { shouldValidate: true });
  };

  const onLoginSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values);
  };

  const onRegisterSubmit = (values: RegisterStaffFormValues) => {
    registerMutation.mutate(
      {
        userName: values.userName,
        fullName: values.fullName,
        role: values.role,
        password: values.password,
      },
      {
        onSuccess: () => {
          const createdUser = values.userName;
          const createdPass = values.password;
          registerForm.reset();
          setMode('login');
          loginForm.setValue('username', createdUser);
          loginForm.setValue('password', createdPass);
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-ivory-100 flex flex-col lg:flex-row">
      {/* Left Architectural Luxury Brand Panel */}
      <div className="relative lg:w-[48%] xl:w-[50%] bg-obsidian-950 text-white overflow-hidden flex flex-col justify-between p-8 sm:p-12 lg:p-14">
        {/* Subtle Gold Architectural Grid & Ambient Glow */}
        <div className="absolute inset-0 architectural-grid opacity-60 pointer-events-none" />
        <div
          className="absolute -top-28 -right-24 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(200, 162, 83, 0.22) 0%, rgba(10, 15, 23, 0) 70%)',
          }}
        />
        <div
          className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.14) 0%, rgba(10, 15, 23, 0) 70%)',
          }}
        />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-obsidian-950 flex items-center justify-center shadow-gold-glow">
              <HotelIcon size={22} strokeWidth={2} />
            </div>
            <div>
              <div className="font-display text-xl tracking-wide text-white leading-none">
                ASA GRAND
              </div>
              <div className="text-[11px] uppercase tracking-[0.22em] text-champagne-400 font-semibold mt-1">
                Hospitality PMS
              </div>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Hotel Service · .NET 8
          </span>
        </div>

        {/* Center Editorial Headline & Live Preview Cards */}
        <div className="relative z-10 my-10 lg:my-0 space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-champagne-400">
              <SparklesIcon size={14} />
              Vận hành khách sạn thông minh
            </span>
            <h1 className="font-display text-3xl sm:text-4xl xl:text-[42px] leading-[1.15] text-white">
              Kiểm soát sơ đồ phòng{' '}
              <span className="text-champagne-400">tinh gọn & chuẩn xác</span> theo thời gian thực.
            </h1>
            <p className="text-sm sm:text-base text-slate-400 max-w-lg leading-relaxed">
              Quản lý trạng thái phòng, Check-in / Check-out kèm phụ thu POS, phân quyền
              JWT bảo mật và đồng bộ bộ lọc thông minh ngay trên thanh địa chỉ.
            </p>
          </div>

          {/* Architectural Room Status Preview Cards */}
          <div className="hidden sm:grid grid-cols-3 gap-3.5 max-w-xl">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-emerald-400 mb-2">
                <BedIcon size={17} />
                <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-500/15 px-2 py-0.5 rounded-full">
                  Sẵn sàng
                </span>
              </div>
              <div className="text-lg font-bold tabular-nums text-white">P.101</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Deluxe Ocean View</div>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-rose-400 mb-2">
                <KeyIcon size={17} />
                <span className="text-[10px] font-mono uppercase tracking-wider bg-rose-500/15 px-2 py-0.5 rounded-full">
                  Đang ở
                </span>
              </div>
              <div className="text-lg font-bold tabular-nums text-white">P.201</div>
              <div className="text-[11px] text-slate-400 mt-0.5">President VIP Suite</div>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-champagne-400 mb-2">
                <ShieldIcon size={17} />
                <span className="text-[10px] font-mono uppercase tracking-wider bg-champagne-500/15 px-2 py-0.5 rounded-full">
                  Bảo mật
                </span>
              </div>
              <div className="text-lg font-bold text-white">JWT RBAC</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Phân quyền vai trò</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-6 border-t border-white/10 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} ASA Grand Hotel Management</span>
          <span className="font-mono text-[11px] text-slate-400">
            React · Redux · TanStack Query · nuqs
          </span>
        </div>
      </div>

      {/* Right Interactive Auth Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-[440px] animate-fade-up">
          {onBackToGuest && (
            <button
              type="button"
              onClick={onBackToGuest}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-obsidian-900 transition"
            >
              <ChevronLeftIcon size={15} />
              Quay lại Website Khách hàng
            </button>
          )}
          <div className="bg-white rounded-2xl border border-ivory-200 shadow-elevated p-7 sm:p-9">
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-ivory-100 border border-ivory-200 mb-7">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-white text-obsidian-900 shadow-sm'
                    : 'text-slate-500 hover:text-obsidian-900'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-white text-obsidian-900 shadow-sm'
                    : 'text-slate-500 hover:text-obsidian-900'
                }`}
              >
                Đăng ký nhân viên
              </button>
            </div>

            {mode === 'login' ? (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-obsidian-900 tracking-tight">
                    Đăng nhập lễ tân & quản lý
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Nhập thông tin tài khoản nhân viên để truy cập sơ đồ phòng.
                  </p>
                </div>

                {/* Quick Demo Account Selector */}
                <div className="mb-6 p-3.5 rounded-xl bg-ivory-50 border border-ivory-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Điền nhanh tài khoản mẫu
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">MK: 123456</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => fillDemoAccount('manager')}
                      className="px-2.5 py-2 rounded-lg text-left border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 transition group"
                    >
                      <div className="text-xs font-bold text-indigo-800 group-hover:text-indigo-900">
                        manager
                      </div>
                      <div className="text-[10px] text-indigo-600">Toàn quyền</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemoAccount('admin')}
                      className="px-2.5 py-2 rounded-lg text-left border border-champagne-400/40 bg-champagne-100/70 hover:bg-champagne-200/70 transition group"
                    >
                      <div className="text-xs font-bold text-obsidian-900">admin</div>
                      <div className="text-[10px] text-champagne-600">Quản trị</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemoAccount('letan')}
                      className="px-2.5 py-2 rounded-lg text-left border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 transition group"
                    >
                      <div className="text-xs font-bold text-emerald-800">letan</div>
                      <div className="text-[10px] text-emerald-600">Lễ tân</div>
                    </button>
                  </div>
                </div>

                {loginMutation.isError && (
                  <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-sm">
                    <AlertCircleIcon size={18} className="shrink-0 mt-0.5" />
                    <span>{(loginMutation.error as Error).message}</span>
                  </div>
                )}

                <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Tên đăng nhập
                    </label>
                    <input
                      type="text"
                      autoComplete="username"
                      placeholder="VD: manager, admin hoặc letan"
                      {...loginForm.register('username')}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white transition outline-none focus:ring-2 ${
                        loginForm.formState.errors.username
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/20'
                          : 'border-ivory-300 focus:border-obsidian-900 focus:ring-obsidian-900/10'
                      }`}
                    />
                    {loginForm.formState.errors.username && (
                      <p className="text-xs text-rose-600 mt-1.5 flex items-center gap-1">
                        <AlertCircleIcon size={13} />
                        {loginForm.formState.errors.username.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Nhập mật khẩu"
                        {...loginForm.register('password')}
                        className={`w-full rounded-xl border px-3.5 py-2.5 pr-11 text-sm bg-ivory-50/50 focus:bg-white transition outline-none focus:ring-2 ${
                          loginForm.formState.errors.password
                            ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/20'
                            : 'border-ivory-300 focus:border-obsidian-900 focus:ring-obsidian-900/10'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-obsidian-900 p-1 transition"
                      >
                        {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-xs text-rose-600 mt-1.5 flex items-center gap-1">
                        <AlertCircleIcon size={13} />
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loginMutation.isPending}
                    className="w-full mt-2 bg-obsidian-900 hover:bg-obsidian-800 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm transition-all shadow-soft flex items-center justify-center gap-2"
                  >
                    {loginMutation.isPending ? (
                      <>
                        <SpinnerIcon size={17} />
                        Đang xác thực JWT...
                      </>
                    ) : (
                      <>
                        <KeyIcon size={16} className="text-champagne-400" />
                        Đăng nhập vào hệ thống
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-2xl font-bold text-obsidian-900 tracking-tight">
                    Tạo tài khoản nhân viên
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Đăng ký nhân sự mới trực tiếp qua API <code className="font-mono text-xs">/auth/register</code>.
                  </p>
                </div>

                {registerMutation.isError && (
                  <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-sm">
                    <AlertCircleIcon size={18} className="shrink-0 mt-0.5" />
                    <span>{(registerMutation.error as Error).message}</span>
                  </div>
                )}

                {registerMutation.isSuccess && (
                  <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-sm">
                    <CheckCircleIcon size={18} className="shrink-0 mt-0.5" />
                    <span>Đăng ký thành công! Bạn có thể đăng nhập ngay.</span>
                  </div>
                )}

                <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Tài khoản
                      </label>
                      <input
                        type="text"
                        placeholder="VD: letan02"
                        {...registerForm.register('userName')}
                        className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                      />
                      {registerForm.formState.errors.userName && (
                        <p className="text-xs text-rose-600 mt-1">
                          {registerForm.formState.errors.userName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Vai trò
                      </label>
                      <select
                        {...registerForm.register('role')}
                        className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                      >
                        <option value="Manager">Manager (Quản lý)</option>
                        <option value="Admin">Admin (Quản trị)</option>
                        <option value="Receptionist">Receptionist (Lễ tân)</option>
                        <option value="Cashier">Cashier (Thu ngân)</option>
                      </select>
                      {registerForm.formState.errors.role && (
                        <p className="text-xs text-rose-600 mt-1">
                          {registerForm.formState.errors.role.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Họ và tên nhân viên
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Nguyễn Minh Anh"
                      {...registerForm.register('fullName')}
                      className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                    />
                    {registerForm.formState.errors.fullName && (
                      <p className="text-xs text-rose-600 mt-1">
                        {registerForm.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Mật khẩu
                      </label>
                      <input
                        type="password"
                        placeholder="Tối thiểu 6 ký tự"
                        {...registerForm.register('password')}
                        className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                      />
                      {registerForm.formState.errors.password && (
                        <p className="text-xs text-rose-600 mt-1">
                          {registerForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Xác nhận
                      </label>
                      <input
                        type="password"
                        placeholder="Nhập lại mật khẩu"
                        {...registerForm.register('confirmPassword')}
                        className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                      />
                      {registerForm.formState.errors.confirmPassword && (
                        <p className="text-xs text-rose-600 mt-1">
                          {registerForm.formState.errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={registerMutation.isPending}
                    className="w-full mt-2 bg-obsidian-900 hover:bg-obsidian-800 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm transition-all shadow-soft flex items-center justify-center gap-2"
                  >
                    {registerMutation.isPending ? (
                      <>
                        <SpinnerIcon size={17} />
                        Đang tạo tài khoản...
                      </>
                    ) : (
                      'Đăng ký nhân viên mới'
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
