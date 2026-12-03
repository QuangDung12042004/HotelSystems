using System.Text;
using AsaPms.BackendTests.Suites;

namespace AsaPms.BackendTests;

public static class Program
{
    public static async Task<int> Main()
    {
        Console.OutputEncoding = Encoding.UTF8;
        Console.WriteLine("============================================================");
        Console.WriteLine("  ASA_PMS — BACKEND AUTOMATED TEST SUITE (.NET 8)");
        Console.WriteLine("============================================================");

        var runner = new TestSuiteRunner();

        await runner.RunSuiteAsync("1. Hotel Domain Business Rules", HotelDomainTests.RegisterAsync);
        await runner.RunSuiteAsync("2. Hotel MediatR Commands, Validation & JWT", HotelApplicationTests.RegisterAsync);
        await runner.RunSuiteAsync("3. FoodOrder (POS) Operations & Cross-Service Contracts", FoodOrderAndContractTests.RegisterAsync);
        await runner.RunSuiteAsync("4. Hotel SQL Server Integration Tests", HotelSqlServerIntegrationTests.RegisterAsync);

        Console.WriteLine();
        Console.WriteLine("------------------------------------------------------------");
        Console.WriteLine($"TOTAL BACKEND TESTS: Passed={runner.Passed}, Failed={runner.Failed}");
        Console.WriteLine("------------------------------------------------------------");

        return runner.Failed == 0 ? 0 : 1;
    }
}
