/* Android lets a program ask its kernel only for a part of what Linux can do and ends one that asks for
 * more (SIGSYS). The libraries of mods are made for computers: when one tries a newer call, it is ready to
 * hear that the kernel does not know it, and goes on in the older way. Here it hears just that. The engine
 * takes the handlers of all signals away right before Java starts, so this one comes back with Java itself,
 * as its agent. */
#define _GNU_SOURCE
#include <errno.h>
#include <signal.h>
#include <stdatomic.h>
#include <string.h>
#include <ucontext.h>
#include <unistd.h>

#ifndef SYS_SECCOMP
#define SYS_SECCOMP 1
#endif

/* The game's log learns the number of a call once. Only write() may be used here. */
static void tell(int number) {
    static atomic_ullong told[8];
    if (number < 0 || number >= 8 * 64) return;
    unsigned long long bit = 1ULL << (number % 64);
    if (atomic_fetch_or(&told[number / 64], bit) & bit) return;
    char line[] = "[Forum Launcher] Android does not know the system call 000: a library goes on without it\n";
    char *digits = strstr(line, "000");
    for (int i = 2; i >= 0; --i, number /= 10) digits[i] = (char)('0' + number % 10);
    ssize_t written = write(STDERR_FILENO, line, sizeof(line) - 1);
    (void)written;
}

static void refused(int number, siginfo_t *info, void *context) {
    if (info->si_code != SYS_SECCOMP) {
        /* Not the kernel's word about a call: the program ends as it would without us. */
        signal(number, SIG_DFL);
        raise(number);
        return;
    }
    int before = errno;
    ucontext_t *at = context;
#if defined(__aarch64__)
    at->uc_mcontext.regs[0] = (unsigned long long)-ENOSYS;
#elif defined(__x86_64__)
    at->uc_mcontext.gregs[REG_RAX] = -ENOSYS;
#else
#error "The register with the answer of a system call is not known here"
#endif
    tell(info->si_syscall);
    errno = before;
}

/* By these signals Android itself asks a program for something: for the stacks of its threads when it is slow
 * to answer (35, debuggerd), for a profile, for a list of open files. bionic, reserved_signals.h. Each program
 * is born with the answers; without them the kernel ends it, so a game that was only slow for a moment closed.
 * Signal 32 is not among them, bionic keeps it blocked. */
enum { FIRST_ASKED = 33, LAST_ASKED = 41 };
static struct sigaction born[LAST_ASKED - FIRST_ASKED + 1];

/* This library is opened before the engine starts Java, while the answers are still in their places. */
__attribute__((constructor)) static void remember(void) {
    for (int number = FIRST_ASKED; number <= LAST_ASKED; ++number)
        if (sigaction(number, NULL, &born[number - FIRST_ASKED])) born[number - FIRST_ASKED].sa_handler = SIG_DFL;
}

static void give_back(void) {
    for (int number = FIRST_ASKED; number <= LAST_ASKED; ++number) {
        const struct sigaction *answer = &born[number - FIRST_ASKED];
        struct sigaction now;
        if (answer->sa_handler == SIG_DFL || sigaction(number, NULL, &now) || now.sa_handler != SIG_DFL) continue;
        sigaction(number, answer, NULL);
    }
}

#ifndef TRY
void serve_desktop_libraries(void); /* desktop.c */
#endif

__attribute__((visibility("default"))) int Agent_OnLoad(void *vm, char *options, void *reserved) {
    (void)vm, (void)options, (void)reserved;
    struct sigaction answer;
    memset(&answer, 0, sizeof(answer));
    answer.sa_sigaction = refused;
    /* On the stack of its own where a thread has one, and also while another signal is answered. */
    answer.sa_flags = SA_SIGINFO | SA_ONSTACK | SA_NODEFER | SA_RESTART;
    sigemptyset(&answer.sa_mask);
    sigaction(SIGSYS, &answer, NULL);
    give_back();
#ifndef TRY
    serve_desktop_libraries();
#endif
    return 0;
}

#ifdef TRY
/* cc -DTRY calls.c -o calls && ./calls: a filter like Android's refuses two calls, and the program lives. It
 * also lives when the system asks for its stacks after the engine has taken the handlers away. On Android
 * itself the answers of the program's birth are tried, elsewhere one of our own. */
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <sys/syscall.h>

static atomic_int asked;
static void answered(int number) { (void)number; atomic_fetch_add(&asked, 1); }

int main(void) {
#ifndef __ANDROID__
    signal(35, answered);
    remember();
#else
    (void)answered;
    if (born[35 - FIRST_ASKED].sa_handler == SIG_DFL) return 6;
#endif
    for (int number = 1; number < 65; ++number) signal(number, SIG_DFL); /* as the engine does */
    struct sock_filter rules[] = {
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_getpgid, 1, 0),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_getsid, 0, 1),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_TRAP),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
    };
    struct sock_fprog filter = {sizeof(rules) / sizeof(*rules), rules};
    Agent_OnLoad(NULL, NULL, NULL);
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) || prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &filter)) return 2;
    for (int turn = 0; turn < 3; ++turn) {
        errno = 0;
        if (syscall(__NR_getpgid, 0) != -1 || errno != ENOSYS) return 3;
        errno = 0;
        if (syscall(__NR_getsid, 0) != -1 || errno != ENOSYS) return 4;
    }
    if (syscall(__NR_getpid) != getpid()) return 5;
    raise(35);
#ifndef __ANDROID__
    if (atomic_load(&asked) != 1) return 7;
#endif
    puts("ok");
    return 0;
}
#endif
