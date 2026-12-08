import toast from 'react-hot-toast';

export function notifySuccess(message: string) {
  return toast.success(message, { duration: 4000 });
}

export function notifyError(message: string) {
  return toast.error(message, { duration: 4500 });
}

export function notifyInfo(message: string) {
  return toast(message, { duration: 3800 });
}

export { toast };
