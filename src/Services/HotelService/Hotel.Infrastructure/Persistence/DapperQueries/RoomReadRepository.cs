using System.Data;
using Dapper;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Hotel.Infrastructure.Persistence.DapperQueries;

public class RoomReadRepository : IRoomReadRepository
{
    private readonly string _connectionString;

    public RoomReadRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("HotelDbConnection")
            ?? throw new InvalidOperationException("Không tìm thấy chuỗi kết nối 'HotelDbConnection'.");
    }

    public async Task<IReadOnlyList<RoomRackDto>> GetRoomRackAsync(
        int? floor,
        int? status,
        CancellationToken cancellationToken = default)
    {
        await using var connection = new SqlConnection(_connectionString);

        //dong goi tham so floor va status
        var parameters = new DynamicParameters();
        parameters.Add("@Floor", floor, DbType.Int32);
        parameters.Add("@Status", status, DbType.Int32);

        // Sử dụng CommandDefinition để truyền được CancellationToken vào Dapper
        var command = new CommandDefinition(
            commandText: "dbo.sp_GetRoomRack",
            parameters: parameters,
            commandType: CommandType.StoredProcedure,
            cancellationToken: cancellationToken);

        var result = await connection.QueryAsync<RoomRackDto>(command);
        return result.ToList().AsReadOnly();
    }
}