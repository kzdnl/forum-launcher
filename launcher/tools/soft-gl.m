// Lets a trial game draw on a Mac without a graphics card, as GitHub's machines with Intel are.
// The window library of the game (GLFW) asks for an accelerated picture only and gets none there;
// without that one word macOS gives its own renderer. It is loaded into Java as an agent, by
// try-game.sh alone, and never goes to players.
#import <AppKit/AppKit.h>
#import <objc/runtime.h>

static id (*choose)(id, SEL, const NSOpenGLPixelFormatAttribute *);

// Which words of the list are followed by a number of their own.
static BOOL has_value(NSOpenGLPixelFormatAttribute word) {
    switch (word) {
        case NSOpenGLPFAAuxBuffers: case NSOpenGLPFAColorSize: case NSOpenGLPFAAlphaSize: case NSOpenGLPFADepthSize:
        case NSOpenGLPFAStencilSize: case NSOpenGLPFAAccumSize: case NSOpenGLPFASampleBuffers: case NSOpenGLPFASamples:
        case NSOpenGLPFARendererID: case NSOpenGLPFAScreenMask: case NSOpenGLPFAOpenGLProfile:
            return YES;
        default:
            return NO;
    }
}

static id choose_any(id self, SEL name, const NSOpenGLPixelFormatAttribute *wanted) {
    NSOpenGLPixelFormatAttribute kept[128];
    int n = 0;
    while (*wanted && n < 125) {
        NSOpenGLPixelFormatAttribute word = *wanted++;
        if (word == NSOpenGLPFAAccelerated) continue;
        kept[n++] = word;
        if (has_value(word)) kept[n++] = *wanted++;
    }
    kept[n] = 0;
    return choose(self, name, kept);
}

__attribute__((visibility("default"))) int Agent_OnLoad(void *vm, char *options, void *reserved) {
    Method method = class_getInstanceMethod([NSOpenGLPixelFormat class], @selector(initWithAttributes:));
    choose = (void *)method_setImplementation(method, (IMP)choose_any);
    return 0;
}
