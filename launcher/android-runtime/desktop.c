/* A mod often brings a library in C for "Linux on ARM". It is made for the C library of a computer (glibc),
 * and a phone has another one (bionic), so the phone does not open it, though its processor could run it.
 * Here such a library is made to fit right before Java opens it: a copy of it asks for the phone's libraries
 * instead, and for this one, which has the few functions the phone lacks.
 *
 * Only a library whose every function is in the list below is touched. The two C libraries share those down
 * to the layout of what they are given. One that needs more stays closed, as before: its mod knows how to
 * do without it, and with it the game would fall somewhere in the middle. */
#define _GNU_SOURCE
#include <ctype.h>
#include <dlfcn.h>
#include <elf.h>
#include <errno.h>
#include <fcntl.h>
#include <link.h>
#include <setjmp.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/auxv.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/sysinfo.h>
#include <unistd.h>

#ifndef STB_GNU_UNIQUE
#define STB_GNU_UNIQUE 10
#endif

/* The name of this library, by which the mended ones find it: it takes the place of "libc.so.6", so it is
 * no longer than that. prepare.py gives it to the linker. */
#define OWN "libgnu.so"

static const char *const LIBRARIES[][2] = {
    {"libc.so.6", OWN}, {"libpthread.so.0", OWN}, {"librt.so.1", OWN}, {"ld-linux-aarch64.so.1", OWN},
    {"libm.so.6", "libm.so"}, {"libdl.so.2", "libdl.so"},
};

static const char *const SHARED[] = {
    /* memory and strings */
    "malloc", "calloc", "realloc", "free", "memalign", "posix_memalign", "memchr", "memrchr", "memcmp", "memcpy",
    "memmove", "memset", "memmem", "strcat", "strchr", "strcmp", "strcpy", "strcspn", "strdup", "strlen", "strncat",
    "strncmp", "strncpy", "strndup", "strnlen", "strpbrk", "strrchr", "strspn", "strstr", "strtok", "strtok_r",
    "strcasecmp", "strncasecmp", "strcasestr", "strerror", "stpcpy", "strsep", "wcslen", "__memcpy_chk",
    "__memmove_chk", "__memset_chk", "__strcat_chk", "__strcpy_chk", "__strncat_chk", "__strncpy_chk", "__stpcpy_chk",
    /* numbers and order */
    "atoi", "atol", "atoll", "atof", "strtol", "strtoll", "strtoul", "strtoull", "strtod", "strtof", "qsort",
    "bsearch", "rand", "srand", "abort", "exit", "_exit", "getenv", "setenv", "environ",
    /* letters */
    "isalnum", "isalpha", "iscntrl", "isdigit", "isgraph", "islower", "isprint", "ispunct", "isspace", "isupper",
    "isxdigit", "tolower", "toupper",
    /* text and files */
    "stdin", "stdout", "stderr", "printf", "fprintf", "sprintf", "snprintf", "vprintf", "vfprintf", "vsprintf",
    "vsnprintf", "sscanf", "vsscanf", "puts", "putchar", "fputc", "fputs", "putc", "fwrite", "fread", "fopen",
    "fopen64", "fdopen", "fclose", "fflush", "fseek", "fseeko", "ftell", "ftello", "rewind", "feof", "ferror",
    "clearerr", "fgetc", "getc", "fgets", "fileno", "perror", "remove", "rename", "mkstemp", "__sprintf_chk", "__snprintf_chk",
    "__vsprintf_chk", "__vsnprintf_chk",
    /* the system */
    "access", "chmod", "close", "dup", "dup2", "fchmod", "fchown", "fcntl", "fdatasync", "fsync", "ftruncate",
    "ftruncate64", "getcwd", "getegid", "geteuid", "getgid", "getpagesize", "getpid", "getppid", "getuid", "isatty",
    "lseek", "lseek64", "mkdir", "open", "open64", "pread", "pread64", "pwrite", "pwrite64", "read", "readlink",
    "rmdir", "unlink", "write", "sched_yield", "sleep", "usleep", "stat", "stat64", "fstat", "fstat64", "lstat",
    "lstat64", "madvise", "mmap", "mmap64", "mprotect", "mremap", "msync", "munmap", "getauxval", "get_nprocs",
    "get_nprocs_conf", "ioctl", "pipe", "poll", "syscall",
    /* time */
    "clock", "clock_gettime", "difftime", "gettimeofday", "gmtime", "gmtime_r", "localtime", "localtime_r", "mktime",
    "nanosleep", "strftime", "time", "utimes",
    /* threads */
    "pthread_attr_destroy", "pthread_attr_init", "pthread_attr_setdetachstate", "pthread_attr_setstacksize",
    "pthread_cond_broadcast", "pthread_cond_destroy", "pthread_cond_init", "pthread_cond_signal",
    "pthread_cond_timedwait", "pthread_cond_wait", "pthread_condattr_destroy", "pthread_condattr_init",
    "pthread_condattr_setclock", "pthread_create", "pthread_detach", "pthread_equal", "pthread_getspecific",
    "pthread_join", "pthread_key_create", "pthread_key_delete", "pthread_mutex_destroy", "pthread_mutex_init",
    "pthread_mutex_lock", "pthread_mutex_trylock", "pthread_mutex_unlock", "pthread_mutexattr_destroy",
    "pthread_mutexattr_init", "pthread_mutexattr_settype", "pthread_once", "pthread_rwlock_destroy",
    "pthread_rwlock_init", "pthread_rwlock_rdlock", "pthread_rwlock_unlock", "pthread_rwlock_wrlock",
    "pthread_self", "pthread_setspecific", "sem_destroy", "sem_init", "sem_post", "sem_trywait", "sem_wait",
    /* numbers with a point */
    "acos", "acosf", "acosh", "asin", "asinf", "asinh", "atan", "atan2", "atan2f", "atanf", "atanh", "cbrt", "cbrtf",
    "ceil", "ceilf", "cos", "cosf", "cosh", "erf", "exp", "exp2", "exp2f", "expf", "expm1", "fabs", "floor",
    "floorf", "fmod", "fmodf", "frexp", "frexpf", "hypot", "hypotf", "ldexp", "ldexpf", "log", "log10", "log10f",
    "log1p", "log2", "log2f", "logf", "lrint", "lrintf", "lround", "lroundf", "modf", "nearbyint", "pow", "powf",
    "rint", "rintf", "round", "roundf", "scalbn", "sin", "sincos", "sincosf", "sinf", "sinh", "sqrt", "sqrtf", "tan",
    "tanf", "tanh", "trunc", "truncf",
    /* what every library has */
    "__cxa_atexit", "__cxa_finalize", "__stack_chk_fail", "__stack_chk_guard", "_setjmp", "setjmp", "longjmp",
    "dl_iterate_phdr", "dladdr", "dlclose", "dlerror", "dlopen", "dlsym",
    /* and what this library adds */
    "__assert_fail", "__errno_location", "__ctype_b_loc", "__ctype_tolower_loc", "__ctype_toupper_loc", "__xstat",
    "__fxstat", "__lxstat", "__xstat64", "__fxstat64", "__lxstat64", "__getauxval", "__isoc99_sscanf",
    "__isoc23_sscanf", "__isoc23_strtol", "__isoc23_strtoll", "__isoc23_strtoul", "__isoc23_strtoull", "__printf_chk",
    "__fprintf_chk", "__vfprintf_chk", "__longjmp_chk", "fcntl64", "sysconf",
};

/* ---- What a phone lacks. ---- */

#define GIVEN __attribute__((visibility("default")))

GIVEN _Noreturn void __assert_fail(const char *what, const char *file, unsigned line, const char *function) {
    fprintf(stderr, "%s:%u: %s: %s\n", file, line, function ? function : "?", what);
    abort();
}

GIVEN int *__errno_location(void) { return &errno; }

/* The tables of letters begin 128 places before the zero: a letter may come as a negative number. */
static unsigned short kinds[384];
static int lower[384], upper[384];

__attribute__((constructor)) static void letters(void) {
    for (int c = -128; c < 256; ++c) {
        int at = c + 128;
        lower[at] = upper[at] = c < -1 ? c + 256 : c;
        if (c < 0 || c > 127) continue;
        lower[at] = tolower(c), upper[at] = toupper(c);
        kinds[at] = (unsigned short)((isupper(c) ? 1 << 8 : 0) | (islower(c) ? 1 << 9 : 0) | (isalpha(c) ? 1 << 10 : 0) |
            (isdigit(c) ? 1 << 11 : 0) | (isxdigit(c) ? 1 << 12 : 0) | (isspace(c) ? 1 << 13 : 0) | (isprint(c) ? 1 << 14 : 0) |
            (isgraph(c) ? 1 << 15 : 0) | (c == ' ' || c == '\t' ? 1 << 0 : 0) | (iscntrl(c) ? 1 << 1 : 0) |
            (ispunct(c) ? 1 << 2 : 0) | (isalnum(c) ? 1 << 3 : 0));
    }
}
GIVEN const unsigned short **__ctype_b_loc(void) {
    static const unsigned short *table = kinds + 128;
    return &table;
}
GIVEN const int **__ctype_tolower_loc(void) {
    static const int *table = lower + 128;
    return &table;
}
GIVEN const int **__ctype_toupper_loc(void) {
    static const int *table = upper + 128;
    return &table;
}

GIVEN int __xstat(int version, const char *path, struct stat *to) { return (void)version, stat(path, to); }
GIVEN int __fxstat(int version, int file, struct stat *to) { return (void)version, fstat(file, to); }
GIVEN int __lxstat(int version, const char *path, struct stat *to) { return (void)version, lstat(path, to); }
GIVEN int __xstat64(int version, const char *path, struct stat *to) { return (void)version, stat(path, to); }
GIVEN int __fxstat64(int version, int file, struct stat *to) { return (void)version, fstat(file, to); }
GIVEN int __lxstat64(int version, const char *path, struct stat *to) { return (void)version, lstat(path, to); }

GIVEN unsigned long __getauxval(unsigned long kind) { return getauxval(kind); }

GIVEN int __isoc99_sscanf(const char *from, const char *format, ...) {
    va_list args;
    va_start(args, format);
    int count = vsscanf(from, format, args);
    va_end(args);
    return count;
}
GIVEN int __isoc23_sscanf(const char *from, const char *format, ...) {
    va_list args;
    va_start(args, format);
    int count = vsscanf(from, format, args);
    va_end(args);
    return count;
}
GIVEN long __isoc23_strtol(const char *from, char **end, int base) { return strtol(from, end, base); }
GIVEN long long __isoc23_strtoll(const char *from, char **end, int base) { return strtoll(from, end, base); }
GIVEN unsigned long __isoc23_strtoul(const char *from, char **end, int base) { return strtoul(from, end, base); }
GIVEN unsigned long long __isoc23_strtoull(const char *from, char **end, int base) { return strtoull(from, end, base); }

GIVEN int __printf_chk(int flag, const char *format, ...) {
    (void)flag;
    va_list args;
    va_start(args, format);
    int count = vprintf(format, args);
    va_end(args);
    return count;
}
GIVEN int __fprintf_chk(FILE *to, int flag, const char *format, ...) {
    (void)flag;
    va_list args;
    va_start(args, format);
    int count = vfprintf(to, format, args);
    va_end(args);
    return count;
}
GIVEN int __vfprintf_chk(FILE *to, int flag, const char *format, va_list args) { return (void)flag, vfprintf(to, format, args); }

GIVEN _Noreturn void __longjmp_chk(jmp_buf to, int value) { longjmp(to, value); }

GIVEN int fcntl64(int file, int command, ...) {
    va_list args;
    va_start(args, command);
    void *with = va_arg(args, void *);
    va_end(args);
    return fcntl(file, command, with);
}

/* The two C libraries number these questions in their own ways; the numbers here are of glibc. */
GIVEN long told(int question) __asm__("sysconf");
long told(int question) {
    struct sysinfo memory;
    struct rlimit files;
    switch (question) {
        case 2: return 100;
        case 4: return getrlimit(RLIMIT_NOFILE, &files) ? -1 : (long)files.rlim_cur;
        case 30: return getpagesize();
        case 83: return get_nprocs_conf();
        case 84: return get_nprocs();
        case 85: case 86:
            if (sysinfo(&memory)) return -1;
            return (long)((question == 85 ? memory.totalram : memory.freeram) * memory.mem_unit / (unsigned long)getpagesize());
        default: errno = EINVAL; return -1;
    }
}

/* ---- The library itself. ---- */

typedef struct {
    unsigned char *data;
    uint64_t size;
    const Elf64_Phdr *parts;
    int count;
} Image;

static void *within(const Image *image, uint64_t offset, uint64_t length) {
    return offset <= image->size && length <= image->size - offset ? image->data + offset : NULL;
}
/* What lies at an address the library will have in memory; the file is from anywhere, so nothing in it is believed. */
static void *held(const Image *image, uint64_t address, uint64_t length) {
    for (int i = 0; i < image->count; ++i) {
        const Elf64_Phdr *part = &image->parts[i];
        if (part->p_type != PT_LOAD || address < part->p_vaddr) continue;
        uint64_t inside = address - part->p_vaddr;
        if (inside < part->p_filesz && length <= part->p_filesz - inside && part->p_offset <= UINT64_MAX - inside)
            return within(image, part->p_offset + inside, length);
    }
    return NULL;
}

static int shared(const char *name) {
    for (size_t i = 0; i < sizeof(SHARED) / sizeof(*SHARED); ++i)
        if (!strcmp(SHARED[i], name)) return 1;
    return 0;
}

/* How many functions the library names in all: its last one stands at the end of the longest list of the table. */
static uint32_t named(const Image *image, uint64_t gnu, const uint32_t *start) {
    uint64_t lists = gnu + 4 * sizeof(uint32_t) + (uint64_t)start[2] * sizeof(uint64_t);
    const uint32_t *first = held(image, lists, (uint64_t)start[0] * sizeof(uint32_t));
    uint32_t last = 0;
    for (uint32_t i = 0; first && i < start[0]; ++i) if (first[i] > last) last = first[i];
    if (last < start[1]) return start[1];
    for (uint64_t chain = lists + (uint64_t)start[0] * sizeof(uint32_t); last < UINT32_MAX; ++last) {
        const uint32_t *link = held(image, chain + (uint64_t)(last - start[1]) * sizeof(uint32_t), sizeof(uint32_t));
        if (!link) return start[1];
        if (*link & 1) return last + 1;
    }
    return start[1];
}

/* Makes the image fit a phone. 0 when it needs no mending or cannot have any: then what it lacks stands in
 * lack, if it is a library of a computer at all. */
static int fit(unsigned char *data, uint64_t size, const char **lack) {
    Image image = {data, size, NULL, 0};
    *lack = NULL;
    const Elf64_Ehdr *head = within(&image, 0, sizeof(*head));
    if (!head || memcmp(head->e_ident, ELFMAG, SELFMAG) || head->e_ident[EI_CLASS] != ELFCLASS64 || head->e_ident[EI_DATA] != ELFDATA2LSB ||
        head->e_machine != EM_AARCH64 || head->e_type != ET_DYN || head->e_phentsize != sizeof(Elf64_Phdr))
        return 0;
    image.parts = within(&image, head->e_phoff, (uint64_t)head->e_phnum * sizeof(Elf64_Phdr));
    if (!image.parts || (uintptr_t)image.parts % _Alignof(Elf64_Phdr)) return 0;
    image.count = head->e_phnum;
    Elf64_Dyn *words = NULL;
    size_t count = 0;
    for (int i = 0; i < image.count; ++i)
        if (image.parts[i].p_type == PT_DYNAMIC) {
            count = image.parts[i].p_filesz / sizeof(Elf64_Dyn);
            words = within(&image, image.parts[i].p_offset, count * sizeof(Elf64_Dyn));
        }
    if (!words || (uintptr_t)words % _Alignof(Elf64_Dyn)) return 0;
    uint64_t text = 0, length = 0, table = 0, hash = 0, gnu = 0;
    for (size_t i = 0; i < count && words[i].d_tag != DT_NULL; ++i) switch (words[i].d_tag) {
        case DT_STRTAB: text = words[i].d_un.d_ptr; break;
        case DT_STRSZ: length = words[i].d_un.d_val; break;
        case DT_SYMTAB: table = words[i].d_un.d_ptr; break;
        case DT_HASH: hash = words[i].d_un.d_ptr; break;
        case DT_GNU_HASH: gnu = words[i].d_un.d_ptr; break;
        default: break;
    }
    char *names = length ? held(&image, text, length) : NULL;
    if (!names || names[length - 1]) return 0;

    /* First only a look: a library that cannot be served is left whole. */
    int foreign = 0;
    const char *unknown = NULL;
    for (size_t i = 0; i < count && words[i].d_tag != DT_NULL; ++i) {
        if (words[i].d_tag != DT_NEEDED) continue;
        if (words[i].d_un.d_val >= length) return 0;
        const char *name = names + words[i].d_un.d_val;
        int known = 0;
        for (size_t k = 0; k < sizeof(LIBRARIES) / sizeof(*LIBRARIES); ++k) known |= !strcmp(name, LIBRARIES[k][0]);
        if (known) foreign = 1;
        else unknown = name;
    }
    if (!foreign) return 0;
    if (unknown) return *lack = unknown, 0;
    /* Those a library asks others for stand before those it gives, and the table of the given tells where. */
    const uint32_t *start = gnu ? held(&image, gnu, 4 * sizeof(uint32_t)) : hash ? held(&image, hash, 2 * sizeof(uint32_t)) : NULL;
    if (!start || (uintptr_t)start % _Alignof(uint32_t) || start[1] < 2) return 0;
    const uint32_t total = gnu ? named(&image, gnu, start) : start[1];
    Elf64_Sym *symbols = held(&image, table, (uint64_t)total * sizeof(Elf64_Sym));
    if (!symbols || (uintptr_t)symbols % _Alignof(Elf64_Sym)) return 0;
    for (uint32_t i = 1; i < start[1]; ++i) {
        if (symbols[i].st_shndx != SHN_UNDEF || ELF64_ST_BIND(symbols[i].st_info) == STB_WEAK) continue;
        if (symbols[i].st_name >= length) return 0;
        if (!shared(names + symbols[i].st_name)) return *lack = names + symbols[i].st_name, 0;
    }

    /* "The only one in the whole program" is a mark of glibc: a phone does not see what bears it. */
    for (uint32_t i = 1; i < total; ++i)
        if (ELF64_ST_BIND(symbols[i].st_info) == STB_GNU_UNIQUE) symbols[i].st_info = ELF64_ST_INFO(STB_GLOBAL, ELF64_ST_TYPE(symbols[i].st_info));

    /* The versions of the functions are of glibc too: without their table the names alone are looked for. */
    size_t kept = 0;
    for (size_t i = 0; i < count; ++i) {
        Elf64_Sxword tag = words[i].d_tag;
        if (tag == DT_VERSYM || tag == DT_VERNEED || tag == DT_VERNEEDNUM || tag == DT_VERDEF || tag == DT_VERDEFNUM) continue;
        if (tag == DT_NEEDED)
            for (size_t k = 0; k < sizeof(LIBRARIES) / sizeof(*LIBRARIES); ++k)
                if (!strcmp(names + words[i].d_un.d_val, LIBRARIES[k][0])) {
                    strcpy(names + words[i].d_un.d_val, LIBRARIES[k][1]);
                    break;
                }
        words[kept++] = words[i];
        if (tag == DT_NULL) break;
    }
    while (kept < count) words[kept++] = (Elf64_Dyn){.d_tag = DT_NULL};
    return 1;
}

static int written(int file, const unsigned char *data, uint64_t size) {
    while (size) {
        ssize_t done = write(file, data, size);
        if (done < 0 && errno == EINTR) continue;
        if (done <= 0) return 0;
        data += done, size -= (uint64_t)done;
    }
    return 1;
}

/* The way to a mended copy, or NULL when the library goes as it is. */
static char *mended(const char *path) {
    int file = open(path, O_RDONLY | O_CLOEXEC);
    if (file < 0) return NULL;
    struct stat about;
    unsigned char *data = MAP_FAILED;
    if (!fstat(file, &about) && S_ISREG(about.st_mode) && about.st_size > 0)
        data = mmap(NULL, (size_t)about.st_size, PROT_READ | PROT_WRITE, MAP_PRIVATE, file, 0);
    close(file);
    if (data == MAP_FAILED) return NULL;
    const char *lack, *name = strrchr(path, '/') + 1, *folder = getenv("TMPDIR");
    char *copy = NULL;
    if (fit(data, (uint64_t)about.st_size, &lack)) {
        if (folder && asprintf(&copy, "%s/forum-%s-XXXXXX", folder, name) < 0) copy = NULL;
        int to = copy ? mkstemp(copy) : -1;
        int whole = to >= 0 && written(to, data, (uint64_t)about.st_size);
        if (to >= 0 && close(to)) whole = 0;
        if (!whole) {
            if (to >= 0) unlink(copy);
            free(copy), copy = NULL;
        }
        dprintf(STDERR_FILENO, "[Forum Launcher] %s is made for a computer: %s\n", name, copy ? "it is opened in a copy that fits the phone" : "no copy of it could be written");
    } else if (lack) dprintf(STDERR_FILENO, "[Forum Launcher] %s is made for a computer and asks for %s: it stays closed\n", name, lack);
    munmap(data, (size_t)about.st_size);
    return copy;
}

static void *opened(const char *path, int flags) {
    char *copy = path && strchr(path, '/') ? mended(path) : NULL;
    if (!copy) return dlopen(path, flags);
    void *library = dlopen(copy, flags);
    unlink(copy);
    free(copy);
    return library;
}

/* Java opens every library of a mod through one function: its place in the table of Java's own library is
 * given to ours. */
static int ours(struct dl_phdr_info *info, size_t size, void *unused) {
    (void)size, (void)unused;
    const char *name = info->dlpi_name ? strrchr(info->dlpi_name, '/') : NULL;
    if (!name || strcmp(name, "/libjvm.so")) return 0;
    const Elf64_Dyn *words = NULL;
    const Elf64_Phdr *sealed = NULL;
    for (int i = 0; i < info->dlpi_phnum; ++i) {
        if (info->dlpi_phdr[i].p_type == PT_DYNAMIC) words = (const void *)(info->dlpi_addr + info->dlpi_phdr[i].p_vaddr);
        if (info->dlpi_phdr[i].p_type == PT_GNU_RELRO) sealed = &info->dlpi_phdr[i];
    }
    const char *names = NULL;
    const Elf64_Sym *symbols = NULL;
    const Elf64_Rela *calls = NULL;
    size_t length = 0;
    for (; words && words->d_tag != DT_NULL; ++words) switch (words->d_tag) {
        case DT_STRTAB: names = (const void *)(info->dlpi_addr + words->d_un.d_ptr); break;
        case DT_SYMTAB: symbols = (const void *)(info->dlpi_addr + words->d_un.d_ptr); break;
        case DT_JMPREL: calls = (const void *)(info->dlpi_addr + words->d_un.d_ptr); break;
        case DT_PLTRELSZ: length = words->d_un.d_val; break;
        default: break;
    }
    if (!names || !symbols || !calls) return 1;
    for (size_t i = 0; i < length / sizeof(*calls); ++i) {
        if (ELF64_R_TYPE(calls[i].r_info) != R_AARCH64_JUMP_SLOT || strcmp(names + symbols[ELF64_R_SYM(calls[i].r_info)].st_name, "dlopen")) continue;
        void **place = (void **)(info->dlpi_addr + calls[i].r_offset);
        size_t page = (size_t)getpagesize();
        void *around = (void *)((uintptr_t)place & ~(page - 1));
        if (mprotect(around, page, PROT_READ | PROT_WRITE)) return 1;
        *place = (void *)opened;
        if (sealed && calls[i].r_offset - sealed->p_vaddr < sealed->p_memsz) mprotect(around, page, PROT_READ);
        return 1;
    }
    return 1;
}

void serve_desktop_libraries(void) { dl_iterate_phdr(ours, NULL); }
