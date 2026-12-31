/* portablemc invokes this command as java. Forge tools run in a fresh Android JVM process. */
#include <arpa/inet.h>
#include <errno.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

static int send_all(int fd, const void *buf, size_t count) {
    const char *p = buf;
    while (count) {
        ssize_t n = send(fd, p, count, MSG_NOSIGNAL);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) return 0;
        p += n;
        count -= (size_t)n;
    }
    return 1;
}

static int send_number(int fd, unsigned int value) {
    uint32_t wire = htonl(value);
    return send_all(fd, &wire, sizeof(wire));
}

int main(int argc, char **argv) {
    const char *version = getenv("FORUM_JAVA_VERSION");
    if (argc == 2 && !strcmp(argv[1], "-version") && version) {
        fprintf(stderr, "openjdk version \"%s\"\n", version);
        return 0;
    }
    const char *name = getenv("FORUM_JAVA_SOCKET");
    const char *major = getenv("FORUM_JAVA_MAJOR");
    struct sockaddr_un address = {.sun_family = AF_UNIX};
    if (!name || !major || strlen(name) >= sizeof(address.sun_path) - 1 || argc < 4 || argc > 4096) return 2;
    memcpy(address.sun_path + 1, name, strlen(name));
    int fd = socket(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0);
    if (fd < 0 || connect(fd, (struct sockaddr *)&address,
        offsetof(struct sockaddr_un, sun_path) + 1 + strlen(name)) < 0) return 1;
    if (!send_number(fd, atoi(major)) || !send_number(fd, argc - 1)) return 1;
    for (int i = 1; i < argc; ++i) {
        size_t n = strlen(argv[i]);
        if (n > 512 * 1024 || !send_number(fd, (unsigned int)n) || !send_all(fd, argv[i], n)) return 1;
    }
    shutdown(fd, SHUT_WR);
    uint32_t status;
    if (recv(fd, &status, sizeof(status), MSG_WAITALL) != sizeof(status)) return 1;
    char log[4096];
    ssize_t n;
    while ((n = read(fd, log, sizeof(log))) > 0) fwrite(log, 1, (size_t)n, stderr);
    close(fd);
    return ntohl(status) == 0 ? 0 : 1;
}
