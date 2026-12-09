using Hotel.Application.Common.Exceptions;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hotel.Infrastructure.Persistence
{
    public class UnitOfWork : IUnitOfWork
    {
        private readonly HotelDbContext _context;
        private IDbContextTransaction? _currentTransaction;

        public UnitOfWork(
            HotelDbContext context,
            IRoomTypeRepository roomTypes,
            IBookingRepository bookings,
            IGuestRepository guests,
            IRoomRepository rooms,
            IUserRepository users,
            IRefreshTokenRepository refreshTokens,
            IAuditLogRepository auditLogs,
            IPromoCodeRepository promoCodes)
        {
            _context = context;
            RoomTypes = roomTypes;
            Bookings = bookings;
            Guests = guests;
            Rooms = rooms;
            Users = users;
            RefreshTokens = refreshTokens;
            AuditLogs = auditLogs;
            PromoCodes = promoCodes;
        }

        public IRoomTypeRepository RoomTypes { get; }
        public IBookingRepository Bookings { get; }
        public IGuestRepository Guests { get; }
        public IRoomRepository Rooms { get; }
        public IUserRepository Users { get; }
        public IRefreshTokenRepository RefreshTokens { get; }
        public IAuditLogRepository AuditLogs { get; }
        public IPromoCodeRepository PromoCodes { get; }

        public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                return await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                // Detach các bản ghi xung đột để luồng batch (như NoShow Worker) không bị kẹt ở lần SaveChanges kế tiếp
                foreach (var entry in ex.Entries)
                {
                    entry.State = EntityState.Detached;
                }

                throw new ConcurrencyException(
                    "Dữ liệu phòng hoặc đơn đặt phòng vừa được một nhân viên khác cập nhật trước đó. Vui lòng tải lại màn hình và thử lại.",
                    ex);
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex, out SqlException? sqlEx))
            {
                throw new ConflictException(BuildUniqueViolationMessage(sqlEx!), ex);
            }
        }

        private static bool IsUniqueConstraintViolation(DbUpdateException ex, out SqlException? sqlEx)
        {
            for (Exception? current = ex.InnerException; current is not null; current = current.InnerException)
            {
                if (current is SqlException sql && (sql.Number == 2601 || sql.Number == 2627))
                {
                    sqlEx = sql;
                    return true;
                }
            }

            sqlEx = null;
            return false;
        }

        private static string BuildUniqueViolationMessage(SqlException sqlEx)
        {
            string msg = sqlEx.Message;
            if (msg.Contains("IX_Rooms_RoomNumber", StringComparison.OrdinalIgnoreCase))
                return "Số phòng đã tồn tại trong khách sạn.";
            if (msg.Contains("IX_RoomTypes_Code", StringComparison.OrdinalIgnoreCase))
                return "Mã hạng phòng đã tồn tại trong hệ thống.";
            if (msg.Contains("IX_Guests_Phone", StringComparison.OrdinalIgnoreCase))
                return "Số điện thoại khách hàng đã tồn tại trong hệ thống.";
            if (msg.Contains("IX_Guests_IdentityNumber", StringComparison.OrdinalIgnoreCase))
                return "Số CCCD/Hộ chiếu đã được đăng ký cho khách hàng khác.";
            if (msg.Contains("IX_Users_UserName", StringComparison.OrdinalIgnoreCase))
                return "Tên đăng nhập đã tồn tại trong hệ thống.";
            if (msg.Contains("IX_Bookings_BookingCode", StringComparison.OrdinalIgnoreCase))
                return "Mã đơn đặt phòng bị trùng lặp, vui lòng thử lại.";

            return "Dữ liệu bị trùng lặp với bản ghi đã tồn tại trong hệ thống.";
        }

        public async Task BeginTransactionAsync(CancellationToken cancellationToken = default)
        {
            if (_currentTransaction != null)
            {
                return;
            }
            _currentTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        }

        public async Task CommitTransactionAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.CommitAsync(cancellationToken);
                }
            }
            catch
            {
                await RollbackTransactionAsync(cancellationToken);
                throw;
            }
            finally
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.DisposeAsync();
                    _currentTransaction = null;
                }
            }
        }

        public async Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.RollbackAsync(cancellationToken);
                }
            }
            finally
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.DisposeAsync();
                    _currentTransaction = null;
                }
            }
        }

        public void Dispose()
        {
            _currentTransaction?.Dispose();
            _context.Dispose();
            GC.SuppressFinalize(this);
        }
    }
}
