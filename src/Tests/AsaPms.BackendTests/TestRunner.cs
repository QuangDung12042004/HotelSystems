using System.Diagnostics;

namespace AsaPms.BackendTests;

public class AssertionException : Exception
{
    public AssertionException(string message) : base(message) { }
}

public static class Assert
{
    public static void True(bool condition, string message = "Expected condition to be true.")
    {
        if (!condition) throw new AssertionException(message);
    }

    public static void False(bool condition, string message = "Expected condition to be false.")
    {
        if (condition) throw new AssertionException(message);
    }

    public static void Equal<T>(T expected, T actual, string? message = null)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
        {
            throw new AssertionException(
                message ?? $"Expected <{expected}> but got <{actual}>.");
        }
    }

    public static void NotNull(object? value, string message = "Expected value not to be null.")
    {
        if (value is null) throw new AssertionException(message);
    }

    public static void Null(object? value, string message = "Expected value to be null.")
    {
        if (value is not null) throw new AssertionException(message);
    }

    public static void Contains(string expectedSubstring, string? actual, string? message = null)
    {
        if (actual is null || !actual.Contains(expectedSubstring, StringComparison.Ordinal))
        {
            throw new AssertionException(
                message ?? $"Expected string '{actual}' to contain '{expectedSubstring}'.");
        }
    }

    public static TException Throws<TException>(Action action, string? expectedMessagePart = null)
        where TException : Exception
    {
        try
        {
            action();
        }
        catch (TException ex)
        {
            if (!string.IsNullOrEmpty(expectedMessagePart))
            {
                Contains(expectedMessagePart, ex.Message);
            }
            return ex;
        }
        catch (Exception ex)
        {
            throw new AssertionException(
                $"Expected exception {typeof(TException).Name} but got {ex.GetType().Name}: {ex.Message}");
        }

        throw new AssertionException(
            $"Expected exception {typeof(TException).Name} was not thrown.");
    }

    public static async Task<TException> ThrowsAsync<TException>(
        Func<Task> action,
        string? expectedMessagePart = null)
        where TException : Exception
    {
        try
        {
            await action();
        }
        catch (TException ex)
        {
            if (!string.IsNullOrEmpty(expectedMessagePart))
            {
                Contains(expectedMessagePart, ex.Message);
            }
            return ex;
        }
        catch (Exception ex)
        {
            throw new AssertionException(
                $"Expected exception {typeof(TException).Name} but got {ex.GetType().Name}: {ex.Message}");
        }

        throw new AssertionException(
            $"Expected exception {typeof(TException).Name} was not thrown.");
    }
}

public class TestSuiteRunner
{
    public int Passed { get; private set; }
    public int Failed { get; private set; }

    public async Task RunSuiteAsync(string suiteName, Func<TestContext, Task> suiteBuilder)
    {
        Console.WriteLine();
        Console.WriteLine($"=== {suiteName} ===");
        var ctx = new TestContext();
        await suiteBuilder(ctx);

        foreach (var (name, testFn) in ctx.Cases)
        {
            var sw = Stopwatch.StartNew();
            try
            {
                await testFn();
                sw.Stop();
                Passed++;
                Console.WriteLine($"  [PASS] {name} ({sw.ElapsedMilliseconds} ms)");
            }
            catch (Exception ex)
            {
                sw.Stop();
                Failed++;
                Console.WriteLine($"  [FAIL] {name} ({sw.ElapsedMilliseconds} ms)");
                Console.WriteLine($"         -> {ex.GetType().Name}: {ex.Message}");
            }
        }
    }

    public sealed class TestContext
    {
        internal List<(string Name, Func<Task> Fn)> Cases { get; } = new();

        public void Test(string name, Action action)
        {
            Cases.Add((name, () =>
            {
                action();
                return Task.CompletedTask;
            }));
        }

        public void TestAsync(string name, Func<Task> action)
        {
            Cases.Add((name, action));
        }
    }
}
